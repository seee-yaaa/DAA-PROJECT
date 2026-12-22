/**
 * Chapter 4 (Graph Optimizations): Floyd-Warshall All-Pairs Shortest Path — O(V^3)
 * Recomputed whenever road blockages or traffic conditions change,
 * giving O(1) distance/battery lookups and fast path reconstruction.
 */
export function computeFloydWarshall(nodes, roads, blockedRoads, trafficRoads) {
  const V = nodes.length;
  const dist = Array.from({ length: V }, () => new Array(V).fill(Infinity));
  const bat = Array.from({ length: V }, () => new Array(V).fill(Infinity));
  const nextNode = Array.from({ length: V }, () => new Array(V).fill(null));
  const nextRoad = Array.from({ length: V }, () => new Array(V).fill(null));

  for (let i = 0; i < V; i++) {
    dist[i][i] = 0;
    bat[i][i] = 0;
    nextNode[i][i] = i;
  }

  for (const r of roads) {
    if (blockedRoads.has(r.id)) continue;
    const isTraffic = trafficRoads.has(r.id);
    const time = r.time * (isTraffic ? 2 : 1);
    const battery = Math.round(r.battery * (isTraffic ? 1.5 : 1));

    if (time < dist[r.from][r.to]) {
      dist[r.from][r.to] = time;
      bat[r.from][r.to] = battery;
      nextNode[r.from][r.to] = r.to;
      nextRoad[r.from][r.to] = r.id;
    }
    if (time < dist[r.to][r.from]) {
      dist[r.to][r.from] = time;
      bat[r.to][r.from] = battery;
      nextNode[r.to][r.from] = r.from;
      nextRoad[r.to][r.from] = r.id;
    }
  }

  // Floyd-Warshall triple loop
  for (let k = 0; k < V; k++) {
    for (let i = 0; i < V; i++) {
      if (dist[i][k] === Infinity) continue;
      for (let j = 0; j < V; j++) {
        if (dist[k][j] === Infinity) continue;
        const alt = dist[i][k] + dist[k][j];
        if (alt < dist[i][j]) {
          dist[i][j] = alt;
          bat[i][j] = bat[i][k] + bat[k][j];
          nextNode[i][j] = nextNode[i][k];
          nextRoad[i][j] = nextRoad[i][k];
        }
      }
    }
  }

  function getPath(startId, targetId) {
    if (startId === targetId) {
      return { path: [startId], roadIds: [], totalTime: 0, totalBattery: 0, reachable: true };
    }
    if (nextNode[startId]?.[targetId] == null || dist[startId][targetId] === Infinity) {
      return { path: [], roadIds: [], totalTime: Infinity, totalBattery: Infinity, reachable: false };
    }

    const path = [startId];
    const roadIds = [];
    let curr = startId;
    while (curr !== targetId) {
      const roadId = nextRoad[curr][targetId];
      const nxt = nextNode[curr][targetId];
      if (nxt == null) break;
      roadIds.push(roadId);
      path.push(nxt);
      curr = nxt;
    }

    return {
      path,
      roadIds,
      totalTime: dist[startId][targetId],
      totalBattery: bat[startId][targetId],
      reachable: true,
    };
  }

  return { dist, bat, getPath };
}
