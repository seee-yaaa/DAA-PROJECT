import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import viteConfig from '../../vite.config.js';
import { buildFloydAdapter, fetchOptimization } from './optimizeClient.js';

test('fetchOptimization: returns parsed JSON on 200 OK', async () => {
  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  let capturedInit = null;

  globalThis.fetch = async (url, init) => {
    capturedUrl = url;
    capturedInit = init;
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ success: true, knapsack: { maxReward: 250 } }),
    };
  };

  try {
    const controller = new AbortController();
    const res = await fetchOptimization({ courierNodeId: 5 }, { signal: controller.signal });
    assert.equal(capturedUrl, '/api/optimize');
    assert.equal(capturedInit.method, 'POST');
    assert.equal(capturedInit.headers['Content-Type'], 'application/json');
    assert.equal(capturedInit.signal, controller.signal);
    assert.equal(res.knapsack.maxReward, 250);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('fetchOptimization: throws backend error message on non-2xx JSON response', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: false,
    status: 400,
    text: async () => JSON.stringify({ success: false, error: 'Invalid courierNodeId' }),
  });

  try {
    await assert.rejects(
      () => fetchOptimization({}),
      (err) => err instanceof Error && err.message === 'Invalid courierNodeId'
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('fetchOptimization: throws clear error on invalid JSON response', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    text: async () => '<html>Bad Gateway</html>',
  });

  try {
    await assert.rejects(
      () => fetchOptimization({}),
      (err) => err instanceof Error && /invalid JSON/i.test(err.message)
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('fetchOptimization: throws clear error when backend is unavailable', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new TypeError('fetch failed');
  };

  try {
    await assert.rejects(
      () => fetchOptimization({}),
      (err) => err instanceof Error && /unavailable/i.test(err.message)
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('fetchOptimization: rethrows AbortError without swallowing it', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    const abortErr = new Error('The operation was aborted.');
    abortErr.name = 'AbortError';
    throw abortErr;
  };

  try {
    await assert.rejects(
      () => fetchOptimization({}, { signal: new AbortController().signal }),
      (err) => err && err.name === 'AbortError'
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('buildFloydAdapter: converts null to Infinity and reconstructs valid/unreachable/same-node paths', () => {
  const nodes = [{ id: 5 }, { id: 6 }, { id: 1 }, { id: 9 }];
  const floydWarshall = {
    dist: [
      [0, 3, 6, null],
      [3, 0, 3, null],
      [6, 3, 0, null],
      [null, null, null, 0],
    ],
    bat: [
      [0, 6, 12, null],
      [6, 0, 6, null],
      [12, 6, 0, null],
      [null, null, null, 0],
    ],
    nextNode: [
      [5, 6, 6, null],
      [5, 6, 1, null],
      [6, 6, 1, null],
      [null, null, null, 9],
    ],
    nextRoad: [
      [null, '5-6', '5-6', null],
      ['5-6', null, '1-6', null],
      ['1-6', '1-6', null, null],
      [null, null, null, null],
    ],
  };

  const adapter = buildFloydAdapter(floydWarshall, nodes);

  // Null -> Infinity
  assert.equal(adapter.dist[0][3], Infinity);
  assert.equal(adapter.bat[0][3], Infinity);

  // Same-node path
  assert.deepEqual(adapter.getPath(5, 5), {
    path: [5],
    roadIds: [],
    totalTime: 0,
    totalBattery: 0,
    reachable: true,
  });

  // Valid multi-hop path
  assert.deepEqual(adapter.getPath(5, 1), {
    path: [5, 6, 1],
    roadIds: ['5-6', '1-6'],
    totalTime: 6,
    totalBattery: 12,
    reachable: true,
  });

  // Unreachable node
  assert.deepEqual(adapter.getPath(5, 9), {
    path: [],
    roadIds: [],
    totalTime: Infinity,
    totalBattery: Infinity,
    reachable: false,
  });

  // Unknown node IDs
  assert.deepEqual(adapter.getPath(5, 999), {
    path: [],
    roadIds: [],
    totalTime: Infinity,
    totalBattery: Infinity,
    reachable: false,
  });
});

test('buildFloydAdapter: guards against cyclic/malformed nextNode matrices', () => {
  const nodes = [{ id: 0 }, { id: 1 }, { id: 2 }];
  const malformed = {
    dist: [
      [0, 5, 10],
      [5, 0, 5],
      [10, 5, 0],
    ],
    bat: [
      [0, 10, 20],
      [10, 0, 10],
      [20, 10, 0],
    ],
    // Cycle: 0 -> 1 -> 0 when targeting 2
    nextNode: [
      [0, 1, 1],
      [0, 1, 0],
      [1, 1, 2],
    ],
    nextRoad: [
      [null, '0-1', '0-1'],
      ['0-1', null, '0-1'],
      ['1-2', '1-2', null],
    ],
  };

  const adapter = buildFloydAdapter(malformed, nodes);
  assert.deepEqual(adapter.getPath(0, 2), {
    path: [],
    roadIds: [],
    totalTime: Infinity,
    totalBattery: Infinity,
    reachable: false,
  });

  // Empty/null matrix input does not crash
  const emptyAdapter = buildFloydAdapter(null, []);
  assert.equal(emptyAdapter.getPath(0, 1).reachable, false);
});

test('buildFloydAdapter: treats NaN and Infinity matrix entries as unreachable Infinity', () => {
  const nodes = [{ id: 0 }, { id: 1 }, { id: 2 }];
  const adapter = buildFloydAdapter(
    {
      dist: [
        [0, NaN, Infinity],
        [NaN, 0, 4],
        [Infinity, 4, 0],
      ],
      bat: [
        [0, 6, Infinity],
        [6, 0, NaN],
        [Infinity, NaN, 0],
      ],
      nextNode: [
        [0, 1, 2],
        [0, 1, 2],
        [0, 1, 2],
      ],
      nextRoad: [
        [null, '0-1', '0-2'],
        ['0-1', null, '1-2'],
        ['0-2', '1-2', null],
      ],
    },
    nodes
  );

  assert.equal(adapter.dist[0][1], Infinity);
  assert.equal(adapter.dist[0][2], Infinity);
  assert.equal(adapter.bat[1][2], Infinity);
  assert.equal(adapter.getPath(0, 1).reachable, false);
  assert.equal(adapter.getPath(0, 2).reachable, false);
  assert.equal(adapter.getPath(1, 2).reachable, false);
});

test('vite.config.js: loads VITE_API_PROXY_TARGET from .env file with fallback', () => {
  const prevCwd = process.cwd();
  const prevEnv = process.env.VITE_API_PROXY_TARGET;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vite-env-test-'));

  try {
    delete process.env.VITE_API_PROXY_TARGET;
    fs.writeFileSync(path.join(tmpDir, '.env'), 'VITE_API_PROXY_TARGET=http://127.0.0.1:4123\n', 'utf8');
    process.chdir(tmpDir);

    const cfgWithEnv = viteConfig({ mode: 'development', command: 'serve' });
    assert.equal(cfgWithEnv.server.proxy['/api'].target, 'http://127.0.0.1:4123');

    fs.rmSync(path.join(tmpDir, '.env'));
    const cfgDefault = viteConfig({ mode: 'development', command: 'serve' });
    assert.equal(cfgDefault.server.proxy['/api'].target, 'http://localhost:3001');
  } finally {
    process.chdir(prevCwd);
    if (prevEnv === undefined) delete process.env.VITE_API_PROXY_TARGET;
    else process.env.VITE_API_PROXY_TARGET = prevEnv;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
