import { Request, Response } from 'express';
import { checkDatabaseHealth } from '../config/db';
import { isCppEngineAvailable } from '../services/cppEngineService';

export async function getHealth(_req: Request, res: Response): Promise<void> {
    const dbConnected = await checkDatabaseHealth();

    res.status(200).json({
        status: 'ok',
        service: 'clockwork-courier-backend',
        database: dbConnected ? 'connected' : 'disconnected',
        cppEngineAvailable: isCppEngineAvailable(),
        timestamp: new Date().toISOString(),
    });
}
