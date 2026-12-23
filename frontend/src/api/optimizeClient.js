const UNREACHABLE_PATH = Object.freeze({
  path: [],
  roadIds: [],
  totalTime: Infinity,
  totalBattery: Infinity,
  reachable: false,
});

function getApiBaseUrl() {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL) {
    return String(import.meta.env.VITE_API_BASE_URL).replace(/\/$/, '');
  }
  return '';
}

/**
 * Calls POST /api/optimize on the Express backend and returns the parsed JSON response.
 * Rethrows AbortError unmodified when cancelled via AbortController.
 */
export async function fetchOptimization(payload, { signal } = {}) {
  const url = `${getApiBaseUrl()}/api/optimize`;

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw err;
    }
    throw new Error('Optimization service is unavailable. Please ensure the backend server is running.', {
      cause: err,
    });
  }

  let data;
  try {
    const rawText = await response.text();
    data = rawText ? JSON.parse(rawText) : null;
  } catch (err) {
    throw new Error('Optimization service returned an invalid JSON response.', {
      cause: err,
    });
  }

  if (!data || typeof data !== 'object') {
    throw new Error('Optimization service returned an empty or invalid response.');
  }

  if (!response.ok || data.success === false) {
    throw new Error(data.error || `Optimization request failed (HTTP ${response.status}).`);
  }

  return data;
}

/**
 * Adapts the C++ floydWarshall response ({ dist, bat, nextNode, nextRoad }) into
 * the { dist, bat, getPath(startId, targetId) } interface expected by App.jsx.
 * Converts JSON null values for unreachable pairs into Infinity.
 */
export function buildFloydAdapter(floydWarshall, nodes = []) {
  const V = Array.isArray(nodes) ? nodes.length : 0;
  const nodeIdToIdx = new Map();
  for (let i = 0; i < V; i++) {
    if (nodes[i] && nodes[i].id != null) {
      nodeIdToIdx.set(nodes[i].id, i);
    }
  }

  const rawDist = Array.isArray(floydWarshall?.dist) ? floydWarshall.dist : [];
  const rawBat = Array.isArray(floydWarshall?.bat) ? floydWarshall.bat : [];
  const rawNextNode = Array.isArray(floydWarshall?.nextNode) ? floydWarshall.nextNode : [];
  const rawNextRoad = Array.isArray(floydWarshall?.nextRoad) ? floydWarshall.nextRoad : [];

  const dist = Array.from({ length: V }, (_, i) => {
    const row = Array.isArray(rawDist[i]) ? rawDist[i] : [];
    return Array.from({ length: V }, (__, j) => (Number.isFinite(row[j]) ? row[j] : Infinity));
  });

  const bat = Array.from({ length: V }, (_, i) => {
    const row = Array.isArray(rawBat[i]) ? rawBat[i] : [];
    return Array.from({ length: V }, (__, j) => (Number.isFinite(row[j]) ? row[j] : Infinity));
  });

  function getPath(startId, targetId) {
    const sIdx = nodeIdToIdx.get(startId);
    const tIdx = nodeIdToIdx.get(targetId);

    if (sIdx === undefined || tIdx === undefined) {
      return { ...UNREACHABLE_PATH, path: [], roadIds: [] };
    }

    if (startId === targetId) {
      return { path: [startId], roadIds: [], totalTime: 0, totalBattery: 0, reachable: true };
    }

    const totalTime = dist[sIdx]?.[tIdx] ?? Infinity;
    const totalBattery = bat[sIdx]?.[tIdx] ?? Infinity;
    if (totalTime === Infinity || totalBattery === Infinity) {
      return { ...UNREACHABLE_PATH, path: [], roadIds: [] };
    }

    const path = [startId];
    const roadIds = [];
    let currIdx = sIdx;
    let steps = 0;

    while (currIdx !== tIdx && steps < V) {
      const nxtId = rawNextNode[currIdx]?.[tIdx];
      const roadId = rawNextRoad[currIdx]?.[tIdx];
      const nxtIdx = nodeIdToIdx.get(nxtId);

      if (nxtId == null || nxtIdx === undefined || nxtIdx === currIdx || !roadId) {
        return { ...UNREACHABLE_PATH, path: [], roadIds: [] };
      }

      roadIds.push(roadId);
      path.push(nxtId);
      currIdx = nxtIdx;
      steps++;
    }

    if (currIdx !== tIdx) {
      return { ...UNREACHABLE_PATH, path: [], roadIds: [] };
    }

    return {
      path,
      roadIds,
      totalTime,
      totalBattery,
      reachable: true,
    };
  }

  return { dist, bat, getPath };
}
