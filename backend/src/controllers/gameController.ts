import { NextFunction, Request, Response } from 'express';
import * as gameService from '../services/gameService';
import { Difficulty } from '../types/game';

function paramString(value: string | string[]): string {
    return Array.isArray(value) ? value[0] : value;
}

export async function createNewGame(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const mapId = typeof req.body?.mapId === 'string' ? req.body.mapId : 'city-01';
        const difficulty = (req.body?.difficulty ?? 'normal') as Difficulty;
        const session = await gameService.createGame(mapId, difficulty);
        res.status(201).json(session);
    } catch (err) {
        next(err);
    }
}

export async function getGameState(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const session = await gameService.getGame(paramString(req.params.gameId));
        res.status(200).json(session);
    } catch (err) {
        next(err);
    }
}

export async function analyzeGameState(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const result = await gameService.analyzeGame(paramString(req.params.gameId));
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
}

export async function acceptDeliveryRequest(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const requestId = Number(req.body?.requestId);
        const session = await gameService.acceptDelivery(
            paramString(req.params.gameId),
            requestId
        );
        res.status(200).json(session);
    } catch (err) {
        next(err);
    }
}

export async function advanceGameTurn(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const action = typeof req.body?.action === 'string' ? req.body.action : '';
        const session = await gameService.advanceGame(
            paramString(req.params.gameId),
            action
        );
        res.status(200).json(session);
    } catch (err) {
        next(err);
    }
}

export async function applyRoadEvent(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const from = Number(req.body?.from);
        const to = Number(req.body?.to);
        const open = req.body?.open as boolean;
        const travelTime =
            req.body?.travelTime !== undefined ? Number(req.body.travelTime) : undefined;

        const session = await gameService.applyRoadEvent(
            paramString(req.params.gameId),
            from,
            to,
            open,
            travelTime
        );
        res.status(200).json(session);
    } catch (err) {
        next(err);
    }
}

export async function getGameResults(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const results = await gameService.getGameResults(paramString(req.params.gameId));
        res.status(200).json(results);
    } catch (err) {
        next(err);
    }
}
