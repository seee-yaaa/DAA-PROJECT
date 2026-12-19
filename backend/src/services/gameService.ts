import crypto from 'crypto';
import { getCityMap, getInitialBudgets } from '../models/cityMaps';
import { AppError, Difficulty, GameSession } from '../types/game';
import { invokeCppEngine, isCppEngineAvailable } from './cppEngineService';
import { findGameById, saveNewGame, updateGameState } from './gameRepository';

export async function createGame(
    mapId = 'city-01',
    difficulty: Difficulty = 'normal'
): Promise<GameSession> {
    const validDifficulties: Difficulty[] = ['easy', 'normal', 'hard'];
    if (!validDifficulties.includes(difficulty)) {
        throw new AppError(
            400,
            'INVALID_INPUT',
            'Difficulty must be one of: easy, normal, hard.'
        );
    }

    const template = getCityMap(mapId);
    if (!template) {
        throw new AppError(400, 'INVALID_INPUT', `Unknown mapId: ${mapId}`);
    }

    const budgets = getInitialBudgets(difficulty);
    const session: GameSession = {
        gameId: `game-${crypto.randomUUID().slice(0, 8)}`,
        mapId: template.mapId,
        difficulty,
        status: 'active',
        currentNode: 0,
        currentTime: 0,
        remainingTime: budgets.remainingTime,
        remainingBattery: budgets.remainingBattery,
        score: 0,
        activeRequestId: null,
        nodes: template.nodes,
        roads: template.roads,
        deliveries: template.baseDeliveries,
        storage: 'memory',
    };

    return saveNewGame(session);
}

export async function getGame(gameId: string): Promise<GameSession> {
    const session = await findGameById(gameId);
    if (!session) {
        throw new AppError(404, 'GAME_NOT_FOUND', `Game '${gameId}' was not found.`);
    }
    return session;
}

export async function analyzeGame(gameId: string): Promise<unknown> {
    const session = await getGame(gameId);

    if (!isCppEngineAvailable()) {
        throw new AppError(
            503,
            'ENGINE_NOT_READY',
            'C++ engine CLI binary is not built yet. Complete the C++ JSON adapter stage to enable live algorithm analysis.'
        );
    }

    return invokeCppEngine({
        command: 'analyze',
        gameState: {
            currentNode: session.currentNode,
            currentTime: session.currentTime,
            remainingTime: session.remainingTime,
            remainingBattery: session.remainingBattery,
            score: session.score,
        },
        roads: session.roads,
        deliveries: session.deliveries,
    });
}

export async function acceptDelivery(
    gameId: string,
    requestId: number
): Promise<GameSession> {
    if (!Number.isInteger(requestId) || requestId <= 0) {
        throw new AppError(400, 'INVALID_INPUT', 'requestId must be a positive integer.');
    }

    const session = await getGame(gameId);
    if (session.status !== 'active') {
        throw new AppError(409, 'GAME_ALREADY_FINISHED', 'This shift has already ended.');
    }
    if (session.activeRequestId !== null) {
        throw new AppError(
            409,
            'DELIVERY_ALREADY_ACTIVE',
            `Delivery ${session.activeRequestId} is already in progress.`
        );
    }

    const delivery = session.deliveries.find((d) => d.id === requestId);
    if (!delivery) {
        throw new AppError(
            404,
            'REQUEST_NOT_FOUND',
            `Delivery request ${requestId} does not exist.`
        );
    }
    if (delivery.status !== 'pending') {
        throw new AppError(
            409,
            'REQUEST_NOT_PENDING',
            `Delivery request ${requestId} is '${delivery.status}', not 'pending'.`
        );
    }
    if (session.currentTime >= delivery.deadline) {
        delivery.status = 'expired';
        await updateGameState(session, 'DELIVERY_EXPIRED', { requestId });
        throw new AppError(
            409,
            'DEADLINE_MISSED',
            `Delivery request ${requestId} has already passed its deadline.`
        );
    }
    if (delivery.estimatedEnergy > session.remainingBattery) {
        throw new AppError(
            409,
            'INSUFFICIENT_BATTERY',
            'The selected delivery requires more battery than available.'
        );
    }

    delivery.status = 'accepted';
    session.activeRequestId = delivery.id;

    return updateGameState(session, 'DELIVERY_ACCEPTED', { requestId });
}

export async function advanceGame(
    gameId: string,
    action: string
): Promise<GameSession> {
    const session = await getGame(gameId);
    if (session.status !== 'active') {
        throw new AppError(409, 'GAME_ALREADY_FINISHED', 'This shift has already ended.');
    }

    if (action === 'end_shift') {
        session.status = 'finished';
        return updateGameState(session, 'SHIFT_ENDED', { reason: 'player_ended' });
    }

    if (action !== 'complete_current_delivery') {
        throw new AppError(
            400,
            'INVALID_INPUT',
            "action must be 'complete_current_delivery' or 'end_shift'."
        );
    }

    if (session.activeRequestId === null) {
        throw new AppError(
            409,
            'NO_ACTIVE_DELIVERY',
            'No accepted delivery is currently active.'
        );
    }

    const delivery = session.deliveries.find((d) => d.id === session.activeRequestId);
    if (!delivery) {
        throw new AppError(404, 'REQUEST_NOT_FOUND', 'Active delivery request was not found.');
    }

    // Simplified step-time fallback until C++ CLI route calculation is wired in.
    const stepTime = delivery.serviceTime + 4;
    const energyUsed = delivery.estimatedEnergy;

    if (stepTime > session.remainingTime) {
        throw new AppError(
            409,
            'INSUFFICIENT_TIME',
            'Not enough shift time remaining to complete this delivery.'
        );
    }
    if (energyUsed > session.remainingBattery) {
        throw new AppError(
            409,
            'INSUFFICIENT_BATTERY',
            'Not enough battery remaining to complete this delivery.'
        );
    }

    session.currentNode = delivery.destinationNode;
    session.currentTime += stepTime;
    session.remainingTime -= stepTime;
    session.remainingBattery -= energyUsed;
    session.activeRequestId = null;

    if (session.currentTime <= delivery.deadline) {
        delivery.status = 'completed';
        session.score += delivery.reward;
    } else {
        delivery.status = 'expired';
    }

    for (const req of session.deliveries) {
        if (req.status === 'pending' && session.currentTime > req.deadline) {
            req.status = 'expired';
        }
    }

    const hasRemainingWork = session.deliveries.some(
        (d) => d.status === 'pending' || d.status === 'accepted'
    );
    if (!hasRemainingWork || session.remainingTime <= 0) {
        session.status = 'finished';
    }

    return updateGameState(session, 'DELIVERY_ADVANCED', {
        requestId: delivery.id,
        status: delivery.status,
    });
}

export async function applyRoadEvent(
    gameId: string,
    from: number,
    to: number,
    open: boolean,
    travelTime?: number
): Promise<GameSession> {
    if (!Number.isInteger(from) || !Number.isInteger(to) || typeof open !== 'boolean') {
        throw new AppError(
            400,
            'INVALID_INPUT',
            'from (int), to (int), and open (boolean) are required.'
        );
    }
    if (travelTime !== undefined && (!Number.isInteger(travelTime) || travelTime < 0)) {
        throw new AppError(
            400,
            'INVALID_INPUT',
            'travelTime must be a non-negative integer.'
        );
    }

    const session = await getGame(gameId);
    if (session.status !== 'active') {
        throw new AppError(409, 'GAME_ALREADY_FINISHED', 'This shift has already ended.');
    }

    const road = session.roads.find(
        (r) => (r.from === from && r.to === to) || (r.from === to && r.to === from)
    );
    if (!road) {
        throw new AppError(
            404,
            'ROAD_NOT_FOUND',
            `No road found between intersections ${from} and ${to}.`
        );
    }

    road.open = open;
    if (travelTime !== undefined) {
        road.travelTime = travelTime;
    }

    return updateGameState(session, 'ROAD_EVENT', { from, to, open, travelTime });
}

export async function getGameResults(gameId: string) {
    const session = await getGame(gameId);

    const completedCount = session.deliveries.filter((d) => d.status === 'completed').length;
    const expiredCount = session.deliveries.filter((d) => d.status === 'expired').length;
    const pendingCount = session.deliveries.filter((d) => d.status === 'pending').length;

    return {
        gameId: session.gameId,
        mapId: session.mapId,
        difficulty: session.difficulty,
        status: session.status,
        score: session.score,
        currentNode: session.currentNode,
        elapsedTime: session.currentTime,
        remainingTime: session.remainingTime,
        remainingBattery: session.remainingBattery,
        completedCount,
        expiredCount,
        pendingCount,
        deliveries: session.deliveries,
    };
}
