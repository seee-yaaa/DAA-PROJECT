import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createApp } from '../app.js';
import { isEngineAvailable, MAX_PAYLOAD_BYTES } from '../engineRunner.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cityGraphPath = path.resolve(__dirname, '../../shared/cityGraph.json');
const cityGraph = JSON.parse(fs.readFileSync(cityGraphPath, 'utf8'));

function buildValidPayload() {
  return {
    nodes: cityGraph.nodes,
    roads: cityGraph.roads,
    blockedRoads: [],
    trafficRoads: [],
    courierNodeId: 5,
    timeLeft: 75,
    battery: 100,
    deliveries: cityGraph.initialDeliveries,
    includeComparison: false,
  };
}

async function withServer(appOptions, fn) {
  const app = createApp(appOptions);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test('1. GET /api/health returns healthy when C++ engine exists', async () => {
  await withServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.status, 'ok');
    assert.equal(body.engineAvailable, true);
    assert.equal(body.engine, 'clockwork-courier-cpp17');
  });
});

test('2. POST /api/optimize returns expected 30-node baseline', async () => {
  await withServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/optimize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildValidPayload()),
    });
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.knapsack.maxReward, 250);
    assert.equal(body.backtracking.bestReward, 285);
    assert.deepEqual(body.backtracking.sequenceIds, ['A', 'E', 'H', 'B', 'F', 'I', 'J']);
    assert.equal(body.nearestCharger.nodeId, 6);
  });
});

test('3. POST /api/optimize rejects malformed JSON body with 400', async () => {
  await withServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/optimize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ invalid json',
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.success, false);
  });
});

test('4. POST /api/optimize rejects missing required fields with 400', async () => {
  await withServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/optimize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courierNodeId: 5 }),
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.success, false);
    assert.match(body.error, /Missing required field/);
  });
});

test('5. POST /api/optimize enforces exact 2 MiB byte boundary', async () => {
  await withServer({}, async (baseUrl) => {
    const base = buildValidPayload();
    const baseStr = JSON.stringify({ ...base, padding: '' });
    const baseBytes = Buffer.byteLength(baseStr, 'utf8');

    // Exactly MAX_PAYLOAD_BYTES (2 MiB) -> accepted by Express and processed by C++ engine
    const exactPadLen = MAX_PAYLOAD_BYTES - baseBytes;
    const exactBody = JSON.stringify({ ...base, padding: 'a'.repeat(exactPadLen) });
    assert.equal(Buffer.byteLength(exactBody, 'utf8'), MAX_PAYLOAD_BYTES);

    const okRes = await fetch(`${baseUrl}/api/optimize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: exactBody,
    });
    const okJson = await okRes.json();
    assert.equal(okRes.status, 200);
    assert.equal(okJson.success, true);
    assert.equal(okJson.knapsack.maxReward, 250);

    // Exactly MAX_PAYLOAD_BYTES + 1 byte -> rejected with 413
    const overBody = JSON.stringify({ ...base, padding: 'a'.repeat(exactPadLen + 1) });
    assert.equal(Buffer.byteLength(overBody, 'utf8'), MAX_PAYLOAD_BYTES + 1);

    const overRes = await fetch(`${baseUrl}/api/optimize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: overBody,
    });
    const overJson = await overRes.json();
    assert.equal(overRes.status, 413);
    assert.equal(overJson.success, false);
  });
});

test('6. POST /api/optimize propagates C++ engine validation errors as 400', async () => {
  await withServer({}, async (baseUrl) => {
    const payload = buildValidPayload();
    payload.courierNodeId = 999;
    const res = await fetch(`${baseUrl}/api/optimize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.success, false);
    assert.match(body.error, /courierNodeId/i);
  });
});

test('7. Missing executable returns 503 on health and optimize', async () => {
  const missingPath = path.join(__dirname, 'does_not_exist_engine');
  await withServer({ enginePath: missingPath }, async (baseUrl) => {
    const hRes = await fetch(`${baseUrl}/api/health`);
    const hBody = await hRes.json();
    assert.equal(hRes.status, 503);
    assert.equal(hBody.engineAvailable, false);

    const oRes = await fetch(`${baseUrl}/api/optimize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildValidPayload()),
    });
    const oBody = await oRes.json();
    assert.equal(oRes.status, 503);
    assert.equal(oBody.success, false);
  });
});

test('8. Engine timeout returns 504 and terminates the child process', async () => {
  const pidFile = path.join(os.tmpdir(), `daa-timeout-pid-${process.pid}-${Date.now()}.txt`);
  const script = `require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(process.pid)); setTimeout(() => {}, 10000);`;

  try {
    await withServer(
      {
        enginePath: process.execPath,
        spawnArgs: ['-e', script],
        timeoutMs: 300,
      },
      async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/optimize`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildValidPayload()),
        });
        const body = await res.json();
        assert.equal(res.status, 504);
        assert.equal(body.success, false);
        assert.match(body.error, /timed out/i);

        // Give OS a brief moment to reap the SIGKILLed child, then verify PID is gone
        await new Promise((r) => setTimeout(r, 80));
        const childPid = Number(fs.readFileSync(pidFile, 'utf8'));
        assert.ok(Number.isInteger(childPid) && childPid > 0);
        assert.throws(() => process.kill(childPid, 0), /ESRCH|EPERM/);
      }
    );
  } finally {
    fs.rmSync(pidFile, { force: true });
  }
});

test('9. Invalid JSON from engine process returns 502', async () => {
  await withServer(
    {
      enginePath: process.execPath,
      spawnArgs: ['-e', 'process.stdout.write("not-valid-json")'],
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/optimize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildValidPayload()),
      });
      const body = await res.json();
      assert.equal(res.status, 502);
      assert.equal(body.success, false);
      assert.match(body.error, /invalid JSON/i);
    }
  );
});

test('10. Concurrent POST /api/optimize requests remain isolated', async () => {
  await withServer({}, async (baseUrl) => {
    const p1 = buildValidPayload();
    const p2 = { ...buildValidPayload(), blockedRoads: ['5-6'] };
    const p3 = { ...buildValidPayload(), blockedRoads: ['5-6', '0-5', '5-10'] };
    const p4 = { ...buildValidPayload(), timeLeft: 0 };

    const post = (payload) =>
      fetch(`${baseUrl}/api/optimize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).then(async (r) => ({ status: r.status, body: await r.json() }));

    const [r1, r2, r3, r4] = await Promise.all([post(p1), post(p2), post(p3), post(p4)]);

    assert.equal(r1.status, 200);
    assert.equal(r1.body.floydWarshall.dist[5][1], 6);
    assert.equal(r1.body.backtracking.bestReward, 285);

    assert.equal(r2.status, 200);
    assert.equal(r2.body.floydWarshall.dist[5][1], 8);

    assert.equal(r3.status, 200);
    assert.equal(r3.body.floydWarshall.dist[5][1], null);
    assert.equal(r3.body.knapsack.maxReward, 0);

    assert.equal(r4.status, 200);
    assert.equal(r4.body.knapsack.maxReward, 0);
    assert.equal(r4.body.backtracking.bestReward, 0);
  });
});

test('11. Directory path in DAA_ENGINE_PATH is rejected as unavailable', async () => {
  const prev = process.env.DAA_ENGINE_PATH;
  process.env.DAA_ENGINE_PATH = __dirname;
  try {
    assert.equal(isEngineAvailable(), false);
    await withServer({}, async (baseUrl) => {
      const hRes = await fetch(`${baseUrl}/api/health`);
      const hBody = await hRes.json();
      assert.equal(hRes.status, 503);
      assert.equal(hBody.engineAvailable, false);

      const oRes = await fetch(`${baseUrl}/api/optimize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildValidPayload()),
      });
      const oBody = await oRes.json();
      assert.equal(oRes.status, 503);
      assert.equal(oBody.success, false);
    });
  } finally {
    if (prev === undefined) delete process.env.DAA_ENGINE_PATH;
    else process.env.DAA_ENGINE_PATH = prev;
  }
});
