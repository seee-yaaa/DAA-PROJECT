import { NextFunction, Request, Response } from 'express';
import { AppError } from '../types/game';

export function notFoundHandler(_req: Request, res: Response): void {
    res.status(404).json({
        error: {
            code: 'INVALID_INPUT',
            message: 'The requested API endpoint does not exist.',
        },
    });
}

export function errorHandler(
    err: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction
): void {
    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            error: {
                code: err.code,
                message: err.message,
            },
        });
        return;
    }

    if (err instanceof SyntaxError && 'body' in err) {
        res.status(400).json({
            error: {
                code: 'INVALID_INPUT',
                message: 'Malformed JSON request body.',
            },
        });
        return;
    }

    const message =
        err instanceof Error ? err.message : 'An unexpected server error occurred.';
    res.status(500).json({
        error: {
            code: 'ENGINE_FAILURE',
            message,
        },
    });
}
