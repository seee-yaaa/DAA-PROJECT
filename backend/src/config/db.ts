import mysql from 'mysql2/promise';
import { env } from './env';

export const pool = mysql.createPool({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    connectTimeout: 2000,
});

export async function checkDatabaseHealth(): Promise<boolean> {
    try {
        await pool.query('SELECT 1');
        return true;
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.warn('[DB] Health check failed:', message);
        return false;
    }
}
