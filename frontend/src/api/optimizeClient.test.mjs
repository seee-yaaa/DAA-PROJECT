import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import viteConfig from '../../vite.config.js';
import {
  buildFloydAdapter,
  buildOptimizePayload,
  evaluateSimulationFeasibility,
  fetchOptimization,
  shouldReoptimizeAfterTrip,
} from './optimizeClient.js';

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

test('buildOptimizePayload: filters to pending deliveries only and converts Sets', () => {
  const payload = buildOptimizePayload({
    nodes: [{ id: 0 }, { id: 1 }],
    roads: [{ id: '0-1', from: 0, to: 1, time: 3, battery: 6 }],
    blockedRoads: new Set(['0-1']),
    trafficRoads: new Set(['1-2']),
    courierNodeId: 0,
    timeLeft: 75,
    battery: 90,
    deliveries: [
      { id: 'A', nodeId: 1, reward: 15, deadline: 10, status: 'pending', label: 'Order A' },
      { id: 'B', nodeId: 1, reward: 20, deadline: 15, status: 'delivered' },
      { id: 'C', nodeId: 1, reward: 25, deadline: 20, status: 'expired' },
      { id: 'D', nodeId: 1, reward: 30, deadline: 25, status: 'delivering' },
      { id: 'E', nodeId: 1, reward: 35, deadline: 30, status: 'expiring' },
    ],
    includeComparison: true,
  });

  assert.deepEqual(payload.blockedRoads, ['0-1']);
  assert.deepEqual(payload.trafficRoads, ['1-2']);
  assert.equal(payload.includeComparison, true);
  assert.deepEqual(payload.deliveries, [{ id: 'A', nodeId: 1, reward: 15, deadline: 10 }]);

  const emptyPayload = buildOptimizePayload({
    nodes: [{ id: 0 }],
    roads: [],
    blockedRoads: new Set(),
    trafficRoads: new Set(),
    courierNodeId: 0,
    timeLeft: 50,
    battery: 100,
    deliveries: [],
  });
  assert.deepEqual(emptyPayload.deliveries, []);
  assert.equal(emptyPayload.includeComparison, false);
});

test('buildFloydAdapter: handles non-contiguous node IDs, invalid dimensions, and missing nextNode/nextRoad', () => {
  const nodes = [{ id: 10 }, { id: 25 }, { id: 42 }];
  const adapter = buildFloydAdapter(
    {
      dist: [
        [0, 4, 9],
        [4, 0, 5],
        [9, 5, 0],
      ],
      bat: [
        [0, 8, 18],
        [8, 0, 10],
        [18, 10, 0],
      ],
      nextNode: [
        [10, 25, 25],
        [10, 25, 42],
        [25, 25, 42],
      ],
      nextRoad: [
        [null, '10-25', '10-25'],
        ['10-25', null, '25-42'],
        ['25-42', '25-42', null],
      ],
    },
    nodes
  );

  // Direct path on non-contiguous IDs
  assert.deepEqual(adapter.getPath(10, 25), {
    path: [10, 25],
    roadIds: ['10-25'],
    totalTime: 4,
    totalBattery: 8,
    reachable: true,
  });

  // Multi-hop path on non-contiguous IDs
  assert.deepEqual(adapter.getPath(10, 42), {
    path: [10, 25, 42],
    roadIds: ['10-25', '25-42'],
    totalTime: 9,
    totalBattery: 18,
    reachable: true,
  });

  // Missing nextRoad or undersized matrix -> never returns a false valid route
  const broken = buildFloydAdapter(
    {
      dist: [[0, 4]],
      bat: [[0, 8]],
      nextNode: [[10, 25]],
      nextRoad: [[null, '']],
    },
    nodes
  );
  assert.equal(broken.getPath(10, 25).reachable, false);
  assert.equal(broken.getPath(10, 42).reachable, false);
});

test('shouldReoptimizeAfterTrip: refreshes only on recharge, off-plan dispatch, or exhausted cache', () => {
  const cachedSeq = [
    { id: 'A', nodeId: 1 },
    { id: 'E', nodeId: 0 },
    { id: 'H', nodeId: 3 },
  ];

  // Auto-sim advancing along cached sequence -> NO reoptimize
  assert.equal(
    shouldReoptimizeAfterTrip({
      recharged: false,
      remainingPending: [{ id: 'E', nodeId: 0 }, { id: 'H', nodeId: 3 }],
      cachedSequence: cachedSeq,
      destNodeId: 1,
    }),
    false
  );

  // Recharge completed -> MUST reoptimize
  assert.equal(
    shouldReoptimizeAfterTrip({
      recharged: true,
      remainingPending: [{ id: 'E', nodeId: 0 }],
      cachedSequence: cachedSeq,
      destNodeId: 6,
    }),
    true
  );

  // Manual off-route dispatch -> MUST reoptimize
  assert.equal(
    shouldReoptimizeAfterTrip({
      recharged: false,
      remainingPending: [{ id: 'A', nodeId: 1 }, { id: 'E', nodeId: 0 }],
      cachedSequence: cachedSeq,
      destNodeId: 11,
    }),
    true
  );

  // Cached route exhausted while other pending deliveries remain -> MUST reoptimize
  assert.equal(
    shouldReoptimizeAfterTrip({
      recharged: false,
      remainingPending: [{ id: 'C', nodeId: 11 }],
      cachedSequence: [{ id: 'A', nodeId: 1 }],
      destNodeId: 1,
    }),
    true
  );

  // All deliveries complete -> NO reoptimize
  assert.equal(
    shouldReoptimizeAfterTrip({
      recharged: false,
      remainingPending: [],
      cachedSequence: cachedSeq,
      destNodeId: 3,
    }),
    false
  );
});

test('request lifecycle: superseded request sequence ignores stale response', async () => {
  const originalFetch = globalThis.fetch;
  let seq = 0;
  let latestApplied = null;

  globalThis.fetch = async (_url, { body, signal }) => {
    const parsed = JSON.parse(body);
    // First request resolves slower than second request
    const delay = parsed.timeLeft === 75 ? 40 : 5;
    await new Promise((r) => setTimeout(r, delay));
    if (signal?.aborted) {
      const err = new Error('Aborted');
      err.name = 'AbortError';
      throw err;
    }
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ success: true, tag: parsed.timeLeft }),
    };
  };

  try {
    const run = (timeLeft) => {
      const reqId = ++seq;
      const controller = new AbortController();
      const promise = fetchOptimization({ timeLeft }, { signal: controller.signal })
        .then((res) => {
          if (!controller.signal.aborted && reqId === seq) {
            latestApplied = res.tag;
          }
        })
        .catch((err) => {
          if (err.name !== 'AbortError') throw err;
        });
      return { controller, promise };
    };

    const r1 = run(75);
    r1.controller.abort(); // superseded by r2
    const r2 = run(60);

    await Promise.all([r1.promise, r2.promise]);
    assert.equal(latestApplied, 60);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('evaluateSimulationFeasibility: handles expired deadlines, insufficient battery, unreachable, and empty feasible set', () => {
  const nodes = [{ id: 5 }, { id: 6 }, { id: 1 }, { id: 9 }];
  const adapter = buildFloydAdapter(
    {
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
    },
    nodes
  );
  const nearestCharger = {
    node: { id: 6 },
    route: adapter.getPath(5, 6),
  };
  const emptyAdvisor = { knapsackOrders: [], backtracking: { sequence: [] } };

  // 1. Expired deadline (trip 6m > deadline 4m) -> no fallback to sortedPending[0], no charger diversion
  const expiredRes = evaluateSimulationFeasibility({
    floydMatrix: adapter,
    courierNodeId: 5,
    sortedPending: [{ id: 'A', nodeId: 1, reward: 15, deadline: 4 }],
    advisor: emptyAdvisor,
    nearestCharger,
    battery: 100,
    timeLeft: 75,
  });
  assert.equal(expiredRes.hasTimeFeasibleOrder, false);
  assert.equal(expiredRes.canReachAnyOrder, false);
  assert.equal(expiredRes.bestOrder, null);
  assert.equal(expiredRes.shouldCharge, false);

  // 2. Insufficient battery (needs 12%, has 8%), but charger is reachable (needs 6%) -> shouldCharge = true
  const lowBatRes = evaluateSimulationFeasibility({
    floydMatrix: adapter,
    courierNodeId: 5,
    sortedPending: [{ id: 'A', nodeId: 1, reward: 15, deadline: 10 }],
    advisor: emptyAdvisor,
    nearestCharger,
    battery: 8,
    timeLeft: 75,
  });
  assert.equal(lowBatRes.hasTimeFeasibleOrder, true);
  assert.equal(lowBatRes.canReachAnyOrder, false);
  assert.equal(lowBatRes.shouldCharge, true);
  assert.equal(lowBatRes.bestOrder.id, 'A');

  // 3. Unreachable delivery -> not feasible, no charger diversion
  const unreachRes = evaluateSimulationFeasibility({
    floydMatrix: adapter,
    courierNodeId: 5,
    sortedPending: [{ id: 'Z', nodeId: 9, reward: 50, deadline: 60 }],
    advisor: emptyAdvisor,
    nearestCharger,
    battery: 100,
    timeLeft: 75,
  });
  assert.equal(unreachRes.hasTimeFeasibleOrder, false);
  assert.equal(unreachRes.canReachAnyOrder, false);
  assert.equal(unreachRes.bestOrder, null);
  assert.equal(unreachRes.shouldCharge, false);
});

test('evaluateSimulationFeasibility: filters stale/infeasible backtracking & knapsack candidates safely', () => {
  // Nodes: 5 (depot), 6 (charger: 3m/6%), 1 (near: 6m/12%), 2 (far: 12m/40%), 9 (unreachable)
  const nodes = [{ id: 5 }, { id: 6 }, { id: 1 }, { id: 2 }, { id: 9 }];
  const adapter = buildFloydAdapter(
    {
      dist: [
        [0, 3, 6, 12, null],
        [3, 0, 3, 9, null],
        [6, 3, 0, 6, null],
        [12, 9, 6, 0, null],
        [null, null, null, null, 0],
      ],
      bat: [
        [0, 6, 12, 40, null],
        [6, 0, 6, 34, null],
        [12, 6, 0, 28, null],
        [40, 34, 28, 0, null],
        [null, null, null, null, 0],
      ],
      nextNode: [
        [5, 6, 6, 6, null],
        [5, 6, 1, 1, null],
        [6, 6, 1, 2, null],
        [6, 1, 2, 2, null],
        [null, null, null, null, 9],
      ],
      nextRoad: [
        [null, '5-6', '5-6', '5-6', null],
        ['5-6', null, '1-6', '1-6', null],
        ['1-6', '1-6', null, '1-2', null],
        ['1-6', '1-2', '1-2', null, null],
        [null, null, null, null, null],
      ],
    },
    nodes
  );
  const nearestCharger = { node: { id: 6 }, route: adapter.getPath(5, 6) };

  const orderExpired = { id: 'EXP', nodeId: 1, reward: 50, deadline: 4 }; // 6m > 4m
  const orderUnreach = { id: 'UNR', nodeId: 9, reward: 60, deadline: 60 }; // unreachable
  const orderFarBat = { id: 'FAR', nodeId: 2, reward: 80, deadline: 30 }; // 12m, 40% bat
  const orderGood = { id: 'OK', nodeId: 1, reward: 25, deadline: 15 }; // 6m, 12% bat

  // 1. First backtracking candidate is deadline-infeasible, second is feasible
  const resBtDeadline = evaluateSimulationFeasibility({
    floydMatrix: adapter,
    courierNodeId: 5,
    sortedPending: [orderExpired, orderGood],
    advisor: { backtracking: { sequence: [orderExpired, orderGood] }, knapsackOrders: [] },
    nearestCharger,
    battery: 100,
    timeLeft: 75,
  });
  assert.equal(resBtDeadline.bestOrder.id, 'OK');
  assert.equal(resBtDeadline.shouldCharge, false);

  // 2. First backtracking candidate is unreachable, another is feasible
  const resBtUnreach = evaluateSimulationFeasibility({
    floydMatrix: adapter,
    courierNodeId: 5,
    sortedPending: [orderUnreach, orderGood],
    advisor: { backtracking: { sequence: [orderUnreach, orderGood] }, knapsackOrders: [] },
    nearestCharger,
    battery: 100,
    timeLeft: 75,
  });
  assert.equal(resBtUnreach.bestOrder.id, 'OK');
  assert.equal(resBtUnreach.shouldCharge, false);

  // 3. First knapsack candidate is infeasible, later candidate is feasible
  const resKsFallback = evaluateSimulationFeasibility({
    floydMatrix: adapter,
    courierNodeId: 5,
    sortedPending: [orderExpired, orderGood],
    advisor: { backtracking: { sequence: [] }, knapsackOrders: [orderExpired, orderGood] },
    nearestCharger,
    battery: 100,
    timeLeft: 75,
  });
  assert.equal(resKsFallback.bestOrder.id, 'OK');
  assert.equal(resKsFallback.shouldCharge, false);

  // 4. First candidate is battery-infeasible (40% > 35%) while another is battery-feasible (12% <= 35%)
  const resBatPrefer = evaluateSimulationFeasibility({
    floydMatrix: adapter,
    courierNodeId: 5,
    sortedPending: [orderFarBat, orderGood],
    advisor: { backtracking: { sequence: [orderFarBat, orderGood] }, knapsackOrders: [orderFarBat] },
    nearestCharger,
    battery: 35,
    timeLeft: 75,
  });
  assert.equal(resBatPrefer.canReachAnyOrder, true);
  assert.equal(resBatPrefer.bestOrder.id, 'OK');
  assert.equal(resBatPrefer.shouldCharge, false);

  // 5. No delivery is battery-feasible, but a time-feasible delivery exists + charger reachable -> shouldCharge = true
  const resChargeUnlock = evaluateSimulationFeasibility({
    floydMatrix: adapter,
    courierNodeId: 5,
    sortedPending: [orderFarBat],
    advisor: { backtracking: { sequence: [] }, knapsackOrders: [] },
    nearestCharger,
    battery: 30,
    timeLeft: 75,
  });
  assert.equal(resChargeUnlock.hasTimeFeasibleOrder, true);
  assert.equal(resChargeUnlock.canReachAnyOrder, false);
  assert.equal(resChargeUnlock.bestOrder.id, 'FAR');
  assert.equal(resChargeUnlock.shouldCharge, true);

  // 6. All deliveries infeasible even when charger is reachable -> bestOrder = null, shouldCharge = false
  const resAllInfeasible = evaluateSimulationFeasibility({
    floydMatrix: adapter,
    courierNodeId: 5,
    sortedPending: [orderExpired, orderUnreach],
    advisor: { backtracking: { sequence: [orderExpired] }, knapsackOrders: [orderUnreach] },
    nearestCharger,
    battery: 20, // even at low battery, no feasible order exists so no charging loop
    timeLeft: 75,
  });
  assert.equal(resAllInfeasible.hasTimeFeasibleOrder, false);
  assert.equal(resAllInfeasible.bestOrder, null);
  assert.equal(resAllInfeasible.shouldCharge, false);

  // 7. Stale/removed delivery in advisor cannot override current pending feasibility
  const staleOrder = { id: 'STALE', nodeId: 1, reward: 99, deadline: 60 };
  const resStale = evaluateSimulationFeasibility({
    floydMatrix: adapter,
    courierNodeId: 5,
    sortedPending: [orderGood],
    advisor: { backtracking: { sequence: [staleOrder] }, knapsackOrders: [staleOrder] },
    nearestCharger,
    battery: 100,
    timeLeft: 75,
  });
  assert.equal(resStale.bestOrder.id, 'OK');
});
