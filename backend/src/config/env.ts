import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
    port: Number(process.env.PORT) || 4000,
    nodeEnv: process.env.NODE_ENV || 'development',
    corsOrigin: process.env.CORS_ORIGIN || '*',
    db: {
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'clockwork_courier',
    },
    cppEngine: {
        executablePath: path.resolve(
            __dirname,
            '../../',
            process.env.CPP_ENGINE_PATH || '../engine/build/clockwork_engine.exe'
        ),
        timeoutMs: Number(process.env.CPP_ENGINE_TIMEOUT_MS) || 3000,
    },
};
