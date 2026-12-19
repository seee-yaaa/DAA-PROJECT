import cors from 'cors';
import express from 'express';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import gameRoutes from './routes/gameRoutes';
import healthRoutes from './routes/healthRoutes';

export function createApp() {
    const app = express();

    app.use(cors({ origin: env.corsOrigin }));
    app.use(express.json());

    app.use('/api', healthRoutes);
    app.use('/api/game', gameRoutes);

    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
}
