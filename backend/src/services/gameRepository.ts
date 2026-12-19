import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/db';
import { getCityMap } from '../models/cityMaps';
import {
    DeliveryRequest,
    DeliveryStatus,
    Difficulty,
    GameSession,
    GameStatus,
    RoadEdge,
} from '../types/game';

const memoryStore = new Map<string, GameSession>();

const CONNECTION_ERROR_CODES = new Set([
    'ECONNREFUSED',
    'ETIMEDOUT',
    'ENOTFOUND',
    'EHOSTUNREACH',
    'ECONNRESET',
    'PROTOCOL_CONNECTION_LOST',
    'ER_BAD_DB_ERROR',
    'ER_ACCESS_DENIED_ERROR',
]);

function isConnectionError(err: unknown): boolean {
    if (typeof err !== 'object' || err === null) {
        return false;
    }
    const code = (err as { code?: unknown }).code;
    return typeof code === 'string' && CONNECTION_ERROR_CODES.has(code);
}

async function safeRollback(connection: { rollback: () => Promise<void> }): Promise<void> {
    try {
        await connection.rollback();
    } catch (rbErr) {
        console.error('[DB] Transaction rollback failed:', rbErr);
    }
}

interface GameRow extends RowDataPacket {
    game_id: string;
    map_id: string;
    difficulty: Difficulty;
    status: GameStatus;
    current_node: number;
    current_time: number;
    remaining_time: number;
    remaining_battery: number;
    score: number;
    active_request_id: number | null;
    roads_json: string | RoadEdge[];
}

interface DeliveryRow extends RowDataPacket {
    request_id: number;
    pickup_node: number;
    destination_node: number;
    reward: number;
    deadline: number;
    service_time: number;
    estimated_energy: number;
    status: DeliveryStatus;
}

export async function saveNewGame(session: GameSession): Promise<GameSession> {
    try {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            await connection.query(
                `INSERT INTO games
                (game_id, map_id, difficulty, status, current_node, current_time, remaining_time, remaining_battery, score, active_request_id, roads_json)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    session.gameId,
                    session.mapId,
                    session.difficulty,
                    session.status,
                    session.currentNode,
                    session.currentTime,
                    session.remainingTime,
                    session.remainingBattery,
                    session.score,
                    session.activeRequestId,
                    JSON.stringify(session.roads),
                ]
            );

            for (const req of session.deliveries) {
                await connection.query(
                    `INSERT INTO delivery_requests
                    (request_id, game_id, pickup_node, destination_node, reward, deadline, service_time, estimated_energy, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        req.id,
                        session.gameId,
                        req.pickupNode,
                        req.destinationNode,
                        req.reward,
                        req.deadline,
                        req.serviceTime,
                        req.estimatedEnergy,
                        req.status,
                    ]
                );
            }

            await connection.commit();
            session.storage = 'mysql';
        } catch (err) {
            await safeRollback(connection);
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        if (isConnectionError(err)) {
            const message = err instanceof Error ? err.message : String(err);
            console.warn('[DB] MySQL unavailable during saveNewGame; using memory fallback:', message);
            session.storage = 'memory';
        } else {
            console.error('[DB] Unexpected error in saveNewGame:', err);
            throw err;
        }
    }

    memoryStore.set(session.gameId, session);
    return session;
}

export async function findGameById(gameId: string): Promise<GameSession | null> {
    try {
        const [gameRows] = await pool.query<GameRow[]>(
            'SELECT * FROM games WHERE game_id = ? LIMIT 1',
            [gameId]
        );

        if (gameRows.length === 0) {
            return memoryStore.get(gameId) ?? null;
        }

        const row = gameRows[0];
        const [deliveryRows] = await pool.query<DeliveryRow[]>(
            'SELECT * FROM delivery_requests WHERE game_id = ? ORDER BY request_id ASC',
            [gameId]
        );

        const mapTemplate = getCityMap(row.map_id);
        const roads: RoadEdge[] =
            typeof row.roads_json === 'string'
                ? (JSON.parse(row.roads_json) as RoadEdge[])
                : row.roads_json;

        const deliveries: DeliveryRequest[] = deliveryRows.map((d) => ({
            id: d.request_id,
            pickupNode: d.pickup_node,
            destinationNode: d.destination_node,
            reward: d.reward,
            deadline: d.deadline,
            serviceTime: d.service_time,
            estimatedEnergy: d.estimated_energy,
            status: d.status,
        }));

        const session: GameSession = {
            gameId: row.game_id,
            mapId: row.map_id,
            difficulty: row.difficulty,
            status: row.status,
            currentNode: row.current_node,
            currentTime: row.current_time,
            remainingTime: row.remaining_time,
            remainingBattery: row.remaining_battery,
            score: row.score,
            activeRequestId: row.active_request_id,
            nodes: mapTemplate ? mapTemplate.nodes : [],
            roads,
            deliveries,
            storage: 'mysql',
        };

        memoryStore.set(gameId, session);
        return session;
    } catch (err) {
        if (isConnectionError(err)) {
            const message = err instanceof Error ? err.message : String(err);
            console.warn('[DB] MySQL unavailable during findGameById; checking memory fallback:', message);
            return memoryStore.get(gameId) ?? null;
        }
        console.error('[DB] Unexpected error in findGameById:', err);
        throw err;
    }
}

export async function updateGameState(
    session: GameSession,
    eventType?: string,
    eventPayload?: unknown
): Promise<GameSession> {
    if (session.storage === 'mysql') {
        try {
            const connection = await pool.getConnection();
            try {
                await connection.beginTransaction();

                await connection.query(
                    `UPDATE games
                    SET status = ?, current_node = ?, current_time = ?, remaining_time = ?,
                        remaining_battery = ?, score = ?, active_request_id = ?, roads_json = ?
                    WHERE game_id = ?`,
                    [
                        session.status,
                        session.currentNode,
                        session.currentTime,
                        session.remainingTime,
                        session.remainingBattery,
                        session.score,
                        session.activeRequestId,
                        JSON.stringify(session.roads),
                        session.gameId,
                    ]
                );

                for (const req of session.deliveries) {
                    await connection.query(
                        `UPDATE delivery_requests SET status = ? WHERE game_id = ? AND request_id = ?`,
                        [req.status, session.gameId, req.id]
                    );
                }

                if (eventType) {
                    await connection.query(
                        `INSERT INTO game_events (game_id, event_type, payload_json) VALUES (?, ?, ?)`,
                        [session.gameId, eventType, JSON.stringify(eventPayload ?? {})]
                    );
                }

                await connection.commit();
            } catch (err) {
                await safeRollback(connection);
                throw err;
            } finally {
                connection.release();
            }
        } catch (err) {
            if (isConnectionError(err)) {
                const message = err instanceof Error ? err.message : String(err);
                console.warn('[DB] MySQL unavailable during updateGameState; switching session to memory fallback:', message);
                session.storage = 'memory';
            } else {
                console.error('[DB] Unexpected error in updateGameState:', err);
                throw err;
            }
        }
    }

    memoryStore.set(session.gameId, session);
    return session;
}
