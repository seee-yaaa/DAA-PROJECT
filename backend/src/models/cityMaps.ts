import { CityNode, DeliveryRequest, Difficulty, RoadEdge } from '../types/game';

interface CityMapTemplate {
    mapId: string;
    nodes: CityNode[];
    roads: RoadEdge[];
    baseDeliveries: DeliveryRequest[];
}

const CITY_01: CityMapTemplate = {
    mapId: 'city-01',
    nodes: [
        { id: 0, label: 'Central Depot', x: 100, y: 200 },
        { id: 1, label: 'Clocktower Plaza', x: 240, y: 110 },
        { id: 2, label: 'Harbor Gate', x: 240, y: 290 },
        { id: 3, label: 'Brass Market', x: 400, y: 110 },
        { id: 4, label: 'Steamworks', x: 400, y: 290 },
        { id: 5, label: 'Skyline Spire', x: 550, y: 150 },
        { id: 6, label: 'Old Foundry', x: 550, y: 270 },
        { id: 7, label: 'North Terminus', x: 700, y: 200 },
    ],
    roads: [
        { from: 0, to: 1, travelTime: 4, energyCost: 3, open: true },
        { from: 0, to: 2, travelTime: 5, energyCost: 4, open: true },
        { from: 1, to: 2, travelTime: 3, energyCost: 2, open: true },
        { from: 1, to: 3, travelTime: 4, energyCost: 3, open: true },
        { from: 2, to: 4, travelTime: 4, energyCost: 3, open: true },
        { from: 3, to: 4, travelTime: 2, energyCost: 2, open: true },
        { from: 3, to: 5, travelTime: 5, energyCost: 4, open: true },
        { from: 4, to: 6, travelTime: 5, energyCost: 4, open: true },
        { from: 5, to: 6, travelTime: 3, energyCost: 2, open: true },
        { from: 5, to: 7, travelTime: 4, energyCost: 3, open: true },
        { from: 6, to: 7, travelTime: 6, energyCost: 5, open: true },
    ],
    baseDeliveries: [
        {
            id: 1,
            pickupNode: -1,
            destinationNode: 3,
            reward: 35,
            deadline: 15,
            serviceTime: 2,
            estimatedEnergy: 6,
            status: 'pending',
        },
        {
            id: 2,
            pickupNode: -1,
            destinationNode: 5,
            reward: 55,
            deadline: 24,
            serviceTime: 3,
            estimatedEnergy: 10,
            status: 'pending',
        },
        {
            id: 3,
            pickupNode: -1,
            destinationNode: 4,
            reward: 30,
            deadline: 18,
            serviceTime: 2,
            estimatedEnergy: 7,
            status: 'pending',
        },
        {
            id: 4,
            pickupNode: -1,
            destinationNode: 7,
            reward: 80,
            deadline: 36,
            serviceTime: 4,
            estimatedEnergy: 13,
            status: 'pending',
        },
        {
            id: 5,
            pickupNode: -1,
            destinationNode: 6,
            reward: 45,
            deadline: 28,
            serviceTime: 2,
            estimatedEnergy: 11,
            status: 'pending',
        },
    ],
};

export function getInitialBudgets(difficulty: Difficulty): {
    remainingTime: number;
    remainingBattery: number;
} {
    switch (difficulty) {
        case 'easy':
            return { remainingTime: 80, remainingBattery: 120 };
        case 'hard':
            return { remainingTime: 45, remainingBattery: 60 };
        case 'normal':
        default:
            return { remainingTime: 60, remainingBattery: 90 };
    }
}

export function getCityMap(mapId: string): CityMapTemplate | null {
    if (mapId === 'city-01') {
        return {
            mapId: CITY_01.mapId,
            nodes: CITY_01.nodes.map((node) => ({ ...node })),
            roads: CITY_01.roads.map((road) => ({ ...road })),
            baseDeliveries: CITY_01.baseDeliveries.map((req) => ({ ...req })),
        };
    }
    return null;
}
