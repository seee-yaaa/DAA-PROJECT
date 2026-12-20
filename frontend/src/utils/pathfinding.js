/**
 * Computes shortest path from startId to targetId using Dijkstra's algorithm,
 * respecting blocked roads and traffic multipliers.
 */
export function findShortestPath(nodes, roads, startId, targetId, blockedRoads, trafficRoads) {
  if (startId === targetId) {
    return { path: [startId], roadIds: [], totalTime: 0, totalBattery: 0, reachable: true };
  }

  const adj = new Map();
  nodes.forEach((n) => adj.set(n.id, []));

  roads.forEach((r) => {
    if (blockedRoads.has(r.id)) return;
    const multiplier = trafficRoads.has(r.id) ? 2 : 1;
    const time = r.time * multiplier;
    const battery = r.battery * (multiplier === 2 ? 1.5 : 1);
    adj.get(r.from).push({ to: r.to, roadId: r.id, time, battery });
    adj.get(r.to).push({ to: r.from, roadId: r.id, time, battery });
  });

  const dist = new Map();
  const bat = new Map();
  const prev = new Map();
  const visited = new Set();

  nodes.forEach((n) => {
    dist.set(n.id, Infinity);
    bat.set(n.id, Infinity);
  });
  dist.set(startId, 0);
  bat.set(startId, 0);

  // Simple priority queue via sorted array for 12 nodes
  const pq = [{ id: startId, d: 0 }];

  while (pq.length > 0) {
    pq.sort((a, b) => a.d - b.d);
    const { id: u } = pq.shift();
    if (visited.has(u)) continue;
    visited.add(u);

    if (u === targetId) break;

    for (const edge of adj.get(u) || []) {
      if (visited.has(edge.to)) continue;
      const alt = dist.get(u) + edge.time;
      if (alt < dist.get(edge.to)) {
        dist.set(edge.to, alt);
        bat.set(edge.to, bat.get(u) + edge.battery);
        prev.set(edge.to, { node: u, roadId: edge.roadId });
        pq.push({ id: edge.to, d: alt });
      }
    }
  }

  if (dist.get(targetId) === Infinity) {
    return { path: [], roadIds: [], totalTime: Infinity, totalBattery: Infinity, reachable: false };
  }

  const path = [];
  const roadIds = [];
  let curr = targetId;
  while (curr !== undefined) {
    path.unshift(curr);
    const p = prev.get(curr);
    if (!p) break;
    roadIds.unshift(p.roadId);
    curr = p.node;
  }

  return {
    path,
    roadIds,
    totalTime: dist.get(targetId),
    totalBattery: Math.round(bat.get(targetId)),
    reachable: true,
  };
}
