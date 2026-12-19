import { createApp } from './app';
import { checkDatabaseHealth } from './config/db';
import { env } from './config/env';
import { isCppEngineAvailable } from './services/cppEngineService';

async function startServer(): Promise<void> {
    const app = createApp();
    const dbConnected = await checkDatabaseHealth();
    const engineReady = isCppEngineAvailable();

    app.listen(env.port, () => {
        console.log(`Clockwork Courier backend listening on http://localhost:${env.port}`);
        console.log(`MySQL status: ${dbConnected ? 'connected' : 'disconnected (using in-memory fallback)'}`);
        console.log(`C++ engine binary: ${engineReady ? 'available' : 'not built yet'}`);
    });
}

startServer().catch((err) => {
    console.error('Failed to start backend server:', err);
    process.exit(1);
});
