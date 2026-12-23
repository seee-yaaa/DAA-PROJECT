import cors from 'cors';
import express from 'express';
import {
  getDefaultEnginePath,
  isEngineAvailable,
  MAX_PAYLOAD_BYTES,
  runCppEngine,
} from './engineRunner.js';

const REQUIRED_FIELDS = ['nodes', 'roads', 'courierNodeId', 'timeLeft', 'battery', 'deliveries'];

export function createApp(options = {}) {
  const app = express();
  const enginePath = options.enginePath || getDefaultEnginePath();
  const timeoutMs = options.timeoutMs;
  const spawnArgs = options.spawnArgs;

  const corsOrigin = process.env.CORS_ORIGIN || '*';
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: MAX_PAYLOAD_BYTES }));

  // Handle malformed JSON and oversized payloads from express.json()
  app.use((err, _req, res, next) => {
    if (!err) return next();
    if (err.type === 'entity.too.large') {
      return res.status(413).json({
        success: false,
        error: 'Request payload exceeds maximum allowed size of 2 MiB.',
      });
    }
    if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
      return res.status(400).json({
        success: false,
        error: 'Malformed JSON in request body.',
      });
    }
    return res.status(500).json({
      success: false,
      error: 'Internal server error.',
    });
  });

  app.get('/api/health', (_req, res) => {
    const available = isEngineAvailable(enginePath);
    const statusCode = available ? 200 : 503;
    res.status(statusCode).json({
      status: available ? 'ok' : 'unavailable',
      engineAvailable: available,
      engine: 'clockwork-courier-cpp17',
      platform: process.platform,
    });
  });

  app.post('/api/optimize', async (req, res) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({
        success: false,
        error: 'Request body must be a JSON object.',
      });
    }

    const missing = REQUIRED_FIELDS.filter((field) => !(field in req.body));
    if (missing.length > 0) {
      return res.status(400).json({
        success: false,
        error: `Missing required field(s): ${missing.join(', ')}.`,
      });
    }

    const result = await runCppEngine(req.body, {
      enginePath,
      timeoutMs,
      spawnArgs,
    });

    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        error: result.error,
      });
    }

    return res.status(200).json(result.data);
  });

  return app;
}
