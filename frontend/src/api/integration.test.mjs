import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createApp } from '../../../backend/app.js';
import {
  buildFloydAdapter,
  buildOptimizePayload,
  fetchOptimization,
} from './optimizeClient.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cityGraphPath = path.resolve(__dirname, '../../../shared/cityGraph.json');
const cityGraph = JSON.parse(fs.readFileSync(cityGraphPath, 'utf8'));

async function withBackendServer(fn) {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (url, init) => {
    const targetUrl = String(url).startsWith('/api/') ? `${baseUrl}${url}` : url;
    return originalFetch(targetUrl, init);
  };
  try {
    await fn(baseUrl);
  } finally {
    globalThis.fetch = originalFetch;
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test('contract: valid 30-node request returns expected optimization and path adapter', async () => {
  await withBackendServer(async () => {
    const payload = buildOptimizePayload({
      nodes: cityGraph.nodes,
      roads: cityGraph.roads,
      blockedRoads: new Set(),
      trafficRoads: new Set(),
      courierNodeId: 5,
      timeLeft: 75,
      battery: 100,
      deliveries: cityGraph.initialDeliveries.map((d) => ({ ...d, status: 'pending' })),
      includeComparison: false,
    });

    const data = await fetchOptimization(payload);
    assert.equal(data.success, true);
    assert.equal(data.knapsack.maxReward, 250);
    assert.equal(data.backtracking.bestReward, 285);
    assert.deepEqual(data.backtracking.sequenceIds, ['A', 'E', 'H', 'B', 'F', 'I', 'J']);
    assert.equal(data.nearestCharger.nodeId, 6);
    assert.equal('benchmark' in data, false);

    const adapter = buildFloydAdapter(data.floydWarshall, cityGraph.nodes);
    assert.deepEqual(adapter.getPath(5, 1), {
      path: [5, 6, 1],
      roadIds: ['5-6', '1-6'],
      totalTime: 6,
      totalBattery: 12,
      reachable: true,
    });
  });
});

test('contract: empty pending queue, blocked roads, traffic, unreachable nodes, and comparison', async () => {
  await withBackendServer(async () => {
    // Empty pending queue (completed orders excluded by buildOptimizePayload)
    const emptyPayload = buildOptimizePayload({
      nodes: cityGraph.nodes,
      roads: cityGraph.roads,
      blockedRoads: new Set(),
      trafficRoads: new Set(),
      courierNodeId: 5,
      timeLeft: 75,
      battery: 100,
      deliveries: [{ id: 'A', nodeId: 1, reward: 15, deadline: 10, status: 'delivered' }],
      includeComparison: true,
    });
    const emptyRes = await fetchOptimization(emptyPayload);
    assert.deepEqual(emptyRes.sortedPendingIds, []);
    assert.equal(emptyRes.knapsack.maxReward, 0);
    assert.equal(emptyRes.backtracking.bestReward, 0);
    assert.ok(emptyRes.benchmark);

    // Blocked road rerouting + 2x traffic
    const incidentPayload = buildOptimizePayload({
      nodes: cityGraph.nodes,
      roads: cityGraph.roads,
      blockedRoads: new Set(['5-6']),
      trafficRoads: new Set(['0-5']),
      courierNodeId: 5,
      timeLeft: 75,
      battery: 100,
      deliveries: cityGraph.initialDeliveries.map((d) => ({ ...d, status: 'pending' })),
      includeComparison: true,
    });
    const incidentRes = await fetchOptimization(incidentPayload);
    const incidentAdapter = buildFloydAdapter(incidentRes.floydWarshall, cityGraph.nodes);
    // 5 -> 0 is 4m * 2 = 8m (12% bat), then 0 -> 1 is 4m (8% bat) => 12m, 20%
    assert.deepEqual(incidentAdapter.getPath(5, 1), {
      path: [5, 0, 1],
      roadIds: ['0-5', '0-1'],
      totalTime: 12,
      totalBattery: 20,
      reachable: true,
    });
    assert.equal(incidentRes.benchmark.dp.reward, incidentRes.benchmark.bruteForce.reward);

    // Unreachable destination
    const isolatedPayload = buildOptimizePayload({
      nodes: cityGraph.nodes,
      roads: cityGraph.roads,
      blockedRoads: new Set(['5-6', '0-5', '5-10']),
      trafficRoads: new Set(),
      courierNodeId: 5,
      timeLeft: 75,
      battery: 100,
      deliveries: cityGraph.initialDeliveries.map((d) => ({ ...d, status: 'pending' })),
    });
    const isolatedRes = await fetchOptimization(isolatedPayload);
    const isolatedAdapter = buildFloydAdapter(isolatedRes.floydWarshall, cityGraph.nodes);
    assert.equal(isolatedAdapter.getPath(5, 1).reachable, false);
    assert.equal(isolatedAdapter.getPath(5, 1).totalTime, Infinity);
    assert.equal(isolatedRes.nearestCharger, null);
  });
});

test('contract: invalid input error and concurrent requests remain isolated', async () => {
  await withBackendServer(async () => {
    const invalidPayload = buildOptimizePayload({
      nodes: cityGraph.nodes,
      roads: cityGraph.roads,
      blockedRoads: new Set(),
      trafficRoads: new Set(),
      courierNodeId: 999,
      timeLeft: 75,
      battery: 100,
      deliveries: [],
    });
    await assert.rejects(() => fetchOptimization(invalidPayload), /courierNodeId/i);

    const p1 = buildOptimizePayload({
      nodes: cityGraph.nodes,
      roads: cityGraph.roads,
      blockedRoads: new Set(),
      trafficRoads: new Set(),
      courierNodeId: 5,
      timeLeft: 75,
      battery: 100,
      deliveries: cityGraph.initialDeliveries.map((d) => ({ ...d, status: 'pending' })),
    });
    const p2 = buildOptimizePayload({
      nodes: cityGraph.nodes,
      roads: cityGraph.roads,
      blockedRoads: new Set(['5-6']),
      trafficRoads: new Set(),
      courierNodeId: 5,
      timeLeft: 75,
      battery: 100,
      deliveries: cityGraph.initialDeliveries.map((d) => ({ ...d, status: 'pending' })),
    });

    const [r1, r2] = await Promise.all([fetchOptimization(p1), fetchOptimization(p2)]);
    assert.equal(buildFloydAdapter(r1.floydWarshall, cityGraph.nodes).getPath(5, 1).totalTime, 6);
    assert.equal(buildFloydAdapter(r2.floydWarshall, cityGraph.nodes).getPath(5, 1).totalTime, 8);
  });
});
