import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const MAX_PAYLOAD_BYTES = 2 * 1024 * 1024; // 2 MiB
export const MAX_OUTPUT_BYTES = 16 * 1024 * 1024; // 16 MiB
export const DEFAULT_TIMEOUT_MS = 5000;

export function getDefaultEnginePath() {
  if (process.env.DAA_ENGINE_PATH) {
    return path.resolve(process.env.DAA_ENGINE_PATH);
  }
  const binaryName = process.platform === 'win32' ? 'daa_engine.exe' : 'daa_engine';
  return path.join(__dirname, binaryName);
}

export function isEngineAvailable(enginePath = getDefaultEnginePath()) {
  try {
    const stat = fs.statSync(enginePath);
    if (!stat.isFile()) return false;
    fs.accessSync(enginePath, fs.constants.F_OK | fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export function runCppEngine(payload, options = {}) {
  const enginePath = options.enginePath || getDefaultEnginePath();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const spawnArgs = options.spawnArgs || [];

  let serialized;
  try {
    serialized = JSON.stringify(payload);
  } catch {
    return Promise.resolve({
      ok: false,
      status: 400,
      error: 'Request payload could not be serialized to JSON.',
    });
  }

  if (Buffer.byteLength(serialized, 'utf8') > MAX_PAYLOAD_BYTES) {
    return Promise.resolve({
      ok: false,
      status: 413,
      error: 'Request payload exceeds maximum allowed size of 2 MiB.',
    });
  }

  if (!isEngineAvailable(enginePath)) {
    return Promise.resolve({
      ok: false,
      status: 503,
      error: 'Optimization engine executable is unavailable.',
    });
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    const child = spawn(enginePath, spawnArgs, {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });

    const stdoutChunks = [];
    const stderrChunks = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;

    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      finish({
        ok: false,
        status: 504,
        error: 'Optimization engine timed out.',
      });
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      if (settled) return;
      stdoutBytes += chunk.length;
      if (stdoutBytes > MAX_OUTPUT_BYTES) {
        child.kill('SIGKILL');
        finish({
          ok: false,
          status: 502,
          error: 'Optimization engine output exceeded safety limit.',
        });
        return;
      }
      stdoutChunks.push(chunk);
    });

    child.stderr.on('data', (chunk) => {
      if (settled) return;
      stderrBytes += chunk.length;
      if (stderrBytes <= 65536) {
        stderrChunks.push(chunk);
      }
    });

    child.on('error', () => {
      finish({
        ok: false,
        status: 502,
        error: 'Failed to start optimization engine process.',
      });
    });

    child.on('close', (code) => {
      if (settled) return;
      const stdoutStr = Buffer.concat(stdoutChunks).toString('utf8').trim();
      const stderrStr = Buffer.concat(stderrChunks).toString('utf8').trim();

      if (stderrStr) {
        console.error('[daa_engine stderr]:', stderrStr);
      }

      let parsed = null;
      if (stdoutStr) {
        try {
          parsed = JSON.parse(stdoutStr);
        } catch {
          parsed = null;
        }
      }

      if (code !== 0) {
        if (parsed && parsed.success === false && typeof parsed.error === 'string') {
          finish({
            ok: false,
            status: 400,
            error: parsed.error,
          });
          return;
        }
        finish({
          ok: false,
          status: 502,
          error: 'Optimization engine execution failed.',
        });
        return;
      }

      if (!parsed || typeof parsed !== 'object') {
        finish({
          ok: false,
          status: 502,
          error: 'Optimization engine returned an invalid JSON response.',
        });
        return;
      }

      finish({
        ok: true,
        status: 200,
        data: parsed,
      });
    });

    child.stdin.on('error', () => {
      // Handled by child close/error events
    });
    child.stdin.end(serialized);
  });
}
