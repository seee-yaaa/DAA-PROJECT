export type DeliveryStatus =
    | 'pending'
    | 'accepted'
    | 'completed'
    | 'expired'
    | 'rejected';

export interface RoadEdge {
    from: number;
    to: number;
    travelTime: number;
    energyCost: number;
    open: boolean;
}

export interface CityNode {
    id: number;
    label: string;
    x: number;
    y: number;
}

export interface DeliveryRequest {
    id: number;
    pickupNode: number;
    destinationNode: number;
    reward: number;
    deadline: number;
    serviceTime: number;
    estimatedEnergy: number;
    status: DeliveryStatus;
}

export type GameStatus = 'active' | 'finished';
export type Difficulty = 'easy' | 'normal' | 'hard';

export interface GameSession {
    gameId: string;
    mapId: string;
    difficulty: Difficulty;
    status: GameStatus;
    currentNode: number;
    currentTime: number;
    remainingTime: number;
    remainingBattery: number;
    score: number;
    activeRequestId: number | null;
    nodes: CityNode[];
    roads: RoadEdge[];
    deliveries: DeliveryRequest[];
    storage: 'mysql' | 'memory';
}

export interface RouteResult {
    reachable: boolean;
    totalTravelTime: number;
    totalEnergy: number;
    path: number[];
}

export interface CppRouteRequest {
    command: 'route';
    nodeCount: number;
    sourceNode: number;
    destinationNode: number;
    roads: RoadEdge[];
}

export interface CppRouteResponse {
    command: 'route';
    reachable: boolean;
    travelTime: number;
    energyCost: number;
    nodes: number[];
}

export type ApiErrorCode =
    | 'GAME_NOT_FOUND'
    | 'GAME_ALREADY_FINISHED'
    | 'REQUEST_NOT_FOUND'
    | 'REQUEST_NOT_PENDING'
    | 'NO_ACTIVE_DELIVERY'
    | 'DELIVERY_ALREADY_ACTIVE'
    | 'NO_ROUTE'
    | 'DEADLINE_MISSED'
    | 'INSUFFICIENT_TIME'
    | 'INSUFFICIENT_BATTERY'
    | 'ROAD_NOT_FOUND'
    | 'INVALID_INPUT'
    | 'ENGINE_NOT_READY'
    | 'ENGINE_FAILURE';

export class AppError extends Error {
    public readonly statusCode: number;
    public readonly code: ApiErrorCode;

    constructor(statusCode: number, code: ApiErrorCode, message: string) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        Object.setPrototypeOf(this, AppError.prototype);
    }
}
