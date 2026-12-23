const UNREACHABLE_PATH = Object.freeze({
  path: [],
  roadIds: [],
  totalTime: Infinity,
  totalBattery: Infinity,
  reachable: false,
});

export const SIMULATION_STATES = Object.freeze({
  READY: 'Ready',
  RUNNING: 'Running',
  PAUSING: 'Pausing',
  PAUSED: 'Paused',
  COMPLETED: 'Completed',
  NO_FEASIBLE_DELIVERIES: 'No Feasible Deliveries',
  ERROR: 'Error',
});

/**
 * Derives the simulation lifecycle state and control capabilities from explicit
 * session/optimizer/animation flags using deterministic precedence:
 * Error > Pausing > Completed > No Feasible Deliveries > Running > Paused > Ready.
 */
export function deriveSimulationState({
  optStatus = 'loading',
  autoSim = false,
  isMoving = false,
  isPausing = false,
  hasStarted = false,
  pendingCount = 0,
  isGameOver = false,
  canDispatchNext = true,
} = {}) {
  const isOptReady = optStatus === 'ready';
  const hasPending = Number(pendingCount) > 0;
  const noFeasibleWork = isGameOver || !canDispatchNext;

  let status;
  if (optStatus === 'error') {
    status = SIMULATION_STATES.ERROR;
  } else if (isPausing === true && isMoving && !autoSim) {
    status = SIMULATION_STATES.PAUSING;
  } else if (isOptReady && !isMoving && !hasPending) {
    status = SIMULATION_STATES.COMPLETED;
  } else if (isOptReady && !isMoving && hasPending && noFeasibleWork) {
    status = SIMULATION_STATES.NO_FEASIBLE_DELIVERIES;
  } else if (autoSim) {
    status = SIMULATION_STATES.RUNNING;
  } else if (hasStarted) {
    status = SIMULATION_STATES.PAUSED;
  } else {
    status = SIMULATION_STATES.READY;
  }

  let primaryAction = 'none';
  let primaryLabel = status;
  if (status === SIMULATION_STATES.READY) {
    primaryAction = 'start';
    primaryLabel = 'Start Simulation';
  } else if (status === SIMULATION_STATES.RUNNING) {
    primaryAction = 'pause';
    primaryLabel = 'Pause';
  } else if (status === SIMULATION_STATES.PAUSING) {
    primaryAction = 'none';
    primaryLabel = 'Pausing…';
  } else if (status === SIMULATION_STATES.PAUSED) {
    primaryAction = 'resume';
    primaryLabel = 'Resume Simulation';
  }

  const canStart = status === SIMULATION_STATES.READY && isOptReady && !isMoving;
  const canPause = status === SIMULATION_STATES.RUNNING;
  const canResume = status === SIMULATION_STATES.PAUSED && isOptReady && !isMoving;
  const canManualDispatch =
    !isMoving &&
    isOptReady &&
    !autoSim &&
    status !== SIMULATION_STATES.COMPLETED &&
    status !== SIMULATION_STATES.NO_FEASIBLE_DELIVERIES &&
    status !== SIMULATION_STATES.ERROR;

  return {
    status,
    primaryAction,
    primaryLabel,
    canStart,
    canPause,
    canResume,
    canManualDispatch,
    canReset: true,
  };
}

function getApiBaseUrl() {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL) {
    return String(import.meta.env.VITE_API_BASE_URL).replace(/\/$/, '');
  }
  return '';
}

/**
 * Builds the POST /api/optimize request payload from React simulation state,
 * filtering deliveries to pending items only.
 */
export function buildOptimizePayload({
  nodes,
  roads,
  blockedRoads,
  trafficRoads,
  courierNodeId,
  timeLeft,
  battery,
  deliveries,
  includeComparison = false,
}) {
  const pending = Array.isArray(deliveries)
    ? deliveries
        .filter((d) => d && d.status === 'pending')
        .map(({ id, nodeId, reward, deadline }) => ({ id, nodeId, reward, deadline }))
    : [];

  return {
    nodes,
    roads,
    blockedRoads: blockedRoads instanceof Set ? Array.from(blockedRoads) : [...(blockedRoads || [])],
    trafficRoads: trafficRoads instanceof Set ? Array.from(trafficRoads) : [...(trafficRoads || [])],
    courierNodeId,
    timeLeft,
    battery,
    deliveries: pending,
    includeComparison: Boolean(includeComparison),
  };
}

/**
 * Determines whether a fresh backend optimization is required after a trip completes.
 * Avoids unnecessary API calls while advancing along a valid cached Backtracking sequence.
 */
export function shouldReoptimizeAfterTrip({
  recharged,
  remainingPending,
  cachedSequence,
  destNodeId,
}) {
  if (recharged) return true;
  if (!Array.isArray(remainingPending) || remainingPending.length === 0) return false;

  const seq = Array.isArray(cachedSequence) ? cachedSequence : [];
  const nextCachedStop = seq[0] || null;
  const remainingCachedStops = seq.filter((seqOrder) =>
    remainingPending.some((p) => p.id === seqOrder.id)
  );
  const stayedOnCachedPlan =
    Boolean(nextCachedStop) &&
    destNodeId === nextCachedStop.nodeId &&
    remainingCachedStops.length > 0;

  return !stayedOnCachedPlan;
}

/**
 * Evaluates delivery feasibility, stranding state, and charging necessity
 * without unsafe fallback to deadline-expired or unreachable orders.
 */
export function evaluateSimulationFeasibility({
  floydMatrix,
  courierNodeId,
  sortedPending,
  advisor,
  nearestCharger,
  battery,
  timeLeft,
}) {
  const pending = Array.isArray(sortedPending) ? sortedPending : [];
  let hasTimeFeasibleOrder = false;
  let canReachAnyOrder = false;
  let firstTimeFeasibleOrder = null;
  let firstFullyFeasibleOrder = null;
  let blockedByBatteryOnly = false;

  const timeFeasibleIds = new Set();
  const fullyFeasibleIds = new Set();

  for (const d of pending) {
    if (!d || d.id == null) continue;
    const r = floydMatrix.getPath(courierNodeId, d.nodeId);
    if (!r.reachable) continue;
    const withinTimeAndDeadline = r.totalTime <= d.deadline && r.totalTime <= timeLeft;
    if (!withinTimeAndDeadline) continue;

    hasTimeFeasibleOrder = true;
    timeFeasibleIds.add(d.id);
    if (!firstTimeFeasibleOrder) firstTimeFeasibleOrder = d;

    if (r.totalBattery <= battery) {
      canReachAnyOrder = true;
      fullyFeasibleIds.add(d.id);
      if (!firstFullyFeasibleOrder) firstFullyFeasibleOrder = d;
    } else {
      blockedByBatteryOnly = true;
    }
  }

  const btSeq = Array.isArray(advisor?.backtracking?.sequence) ? advisor.backtracking.sequence : [];
  const ksOrders = Array.isArray(advisor?.knapsackOrders) ? advisor.knapsackOrders : [];

  // Prefer a currently battery-, time-, and deadline-feasible order when one exists;
  // otherwise select a time-feasible order so charging can unlock it.
  const bestOrder =
    btSeq.find((d) => d && fullyFeasibleIds.has(d.id)) ||
    ksOrders.find((d) => d && fullyFeasibleIds.has(d.id)) ||
    firstFullyFeasibleOrder ||
    btSeq.find((d) => d && timeFeasibleIds.has(d.id)) ||
    ksOrders.find((d) => d && timeFeasibleIds.has(d.id)) ||
    firstTimeFeasibleOrder ||
    null;

  if (
    pending.length === 0 ||
    !hasTimeFeasibleOrder ||
    !nearestCharger ||
    nearestCharger.node.id === courierNodeId ||
    nearestCharger.route.totalBattery > battery ||
    nearestCharger.route.totalTime > timeLeft
  ) {
    return {
      hasTimeFeasibleOrder,
      canReachAnyOrder,
      shouldCharge: false,
      bestOrder,
    };
  }

  const bestRoute = bestOrder ? floydMatrix.getPath(courierNodeId, bestOrder.nodeId) : null;
  const nextOrderNeedsBattery =
    Boolean(bestRoute?.reachable) &&
    bestRoute.totalTime <= bestOrder.deadline &&
    bestRoute.totalTime <= timeLeft &&
    bestRoute.totalBattery > battery;

  const shouldCharge =
    battery <= 28 ||
    nextOrderNeedsBattery ||
    (btSeq.length === 0 && blockedByBatteryOnly);

  return {
    hasTimeFeasibleOrder,
    canReachAnyOrder,
    shouldCharge,
    bestOrder,
  };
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
