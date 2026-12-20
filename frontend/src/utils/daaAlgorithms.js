import { findShortestPath } from './pathfinding';

/**
 * 1. Min-Heap (Binary Heap) for O(1) peek and O(log n) push/pop
 */
export class MinHeap {
  constructor(compareFn) {
    this.data = [];
    this.compare = compareFn;
  }

  size() {
    return this.data.length;
  }

  peek() {
    return this.data[0] || null;
  }

  push(item) {
    this.data.push(item);
    let idx = this.data.length - 1;
    while (idx > 0) {
      const parent = Math.floor((idx - 1) / 2);
      if (this.compare(this.data[idx], this.data[parent]) < 0) {
        [this.data[idx], this.data[parent]] = [this.data[parent], this.data[idx]];
        idx = parent;
      } else {
        break;
      }
    }
  }

  pop() {
    if (this.data.length === 0) return null;
    const top = this.data[0];
    const last = this.data.pop();
    if (this.data.length > 0) {
      this.data[0] = last;
      this._heapifyDown(0);
    }
    return top;
  }

  _heapifyDown(idx) {
    const n = this.data.length;
    while (true) {
      let smallest = idx;
      const left = 2 * idx + 1;
      const right = 2 * idx + 2;
      if (left < n && this.compare(this.data[left], this.data[smallest]) < 0) smallest = left;
      if (right < n && this.compare(this.data[right], this.data[smallest]) < 0) smallest = right;
      if (smallest !== idx) {
        [this.data[idx], this.data[smallest]] = [this.data[smallest], this.data[idx]];
        idx = smallest;
      } else {
        break;
      }
    }
  }
}

/**
 * 2. Segment Tree for O(log E) dynamic road-cost updates & congestion queries
 */
export class SegmentTree {
  constructor(costs) {
    this.n = costs.length;
    this.sumTree = new Array(4 * this.n).fill(0);
    this.maxTree = new Array(4 * this.n).fill(0);
    if (this.n > 0) this._build(costs, 1, 0, this.n - 1);
  }

  _build(costs, node, l, r) {
    if (l === r) {
      this.sumTree[node] = costs[l];
      this.maxTree[node] = costs[l];
      return;
    }
    const mid = Math.floor((l + r) / 2);
    this._build(costs, 2 * node, l, mid);
    this._build(costs, 2 * node + 1, mid + 1, r);
    this.sumTree[node] = this.sumTree[2 * node] + this.sumTree[2 * node + 1];
    this.maxTree[node] = Math.max(this.maxTree[2 * node], this.maxTree[2 * node + 1]);
  }

  updateCost(idx, val) {
    this._update(1, 0, this.n - 1, idx, val);
  }

  _update(node, l, r, idx, val) {
    if (l === r) {
      this.sumTree[node] = val;
      this.maxTree[node] = val;
      return;
    }
    const mid = Math.floor((l + r) / 2);
    if (idx <= mid) this._update(2 * node, l, mid, idx, val);
    else this._update(2 * node + 1, mid + 1, r, idx, val);
    this.sumTree[node] = this.sumTree[2 * node] + this.sumTree[2 * node + 1];
    this.maxTree[node] = Math.max(this.maxTree[2 * node], this.maxTree[2 * node + 1]);
  }

  queryTotalCost() {
    return this.n > 0 ? this.sumTree[1] : 0;
  }

  queryMaxCost() {
    return this.n > 0 ? this.maxTree[1] : 0;
  }
}

/**
 * 3. Divide & Conquer: Merge Sort deliveries by deadline (O(n log n))
 */
export function mergeSortDeliveries(deliveries) {
  if (deliveries.length <= 1) return [...deliveries];
  const mid = Math.floor(deliveries.length / 2);
  const left = mergeSortDeliveries(deliveries.slice(0, mid));
  const right = mergeSortDeliveries(deliveries.slice(mid));
  return merge(left, right);
}

function merge(left, right) {
  const result = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (
      left[i].deadline < right[j].deadline ||
      (left[i].deadline === right[j].deadline && left[i].reward > right[j].reward)
    ) {
      result.push(left[i++]);
    } else {
      result.push(right[j++]);
    }
  }
  return result.concat(left.slice(i)).concat(right.slice(j));
}

/**
 * 4. Greedy Algorithm: Select next feasible delivery with best reward / (time + urgency)
 */
export function greedyNextDelivery(
  nodes,
  roads,
  courierNodeId,
  pendingDeliveries,
  timeLeft,
  batteryLeft,
  blockedRoads,
  trafficRoads
) {
  let best = null;
  let bestScore = -Infinity;

  for (const d of pendingDeliveries) {
    const route = findShortestPath(
      nodes,
      roads,
      courierNodeId,
      d.nodeId,
      blockedRoads,
      trafficRoads
    );
    if (!route.reachable) continue;
    if (route.totalTime > d.deadline || route.totalTime > timeLeft) continue;
    if (route.totalBattery > batteryLeft) continue;

    const urgencyBonus = Math.max(1, d.deadline - route.totalTime);
    const score = (d.reward / Math.max(1, route.totalTime)) + 10 / urgencyBonus;
    if (score > bestScore) {
      bestScore = score;
      best = { delivery: d, route, greedyScore: score.toFixed(2) };
    }
  }

  return best;
}

/**
 * 5. Dynamic Programming (0/1 Knapsack): Max reward under time capacity T (O(n * T))
 */
export function dpOptimalBatch(
  nodes,
  roads,
  courierNodeId,
  pendingDeliveries,
  timeLeft,
  blockedRoads,
  trafficRoads
) {
  const T = Math.max(0, Math.floor(timeLeft));
  const items = pendingDeliveries.map((d) => {
    const route = findShortestPath(
      nodes,
      roads,
      courierNodeId,
      d.nodeId,
      blockedRoads,
      trafficRoads
    );
    return {
      delivery: d,
      cost: route.reachable && route.totalTime <= d.deadline ? route.totalTime : Infinity,
    };
  });

  const n = items.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(T + 1).fill(0));

  for (let i = 1; i <= n; i++) {
    const { cost, delivery } = items[i - 1];
    for (let t = 0; t <= T; t++) {
      dp[i][t] = dp[i - 1][t];
      if (cost <= t) {
        dp[i][t] = Math.max(dp[i][t], dp[i - 1][t - cost] + delivery.reward);
      }
    }
  }

  const chosenIds = [];
  let t = T;
  for (let i = n; i >= 1; i--) {
    if (dp[i][t] !== dp[i - 1][t]) {
      chosenIds.unshift(items[i - 1].delivery.id);
      t -= items[i - 1].cost;
    }
  }

  return { maxReward: dp[n][T], chosenIds };
}

/**
 * 6. Backtracking: Find exact delivery sequence meeting all individual deadlines & battery
 */
export function backtrackDeliverySequence(
  nodes,
  roads,
  startNodeId,
  pendingDeliveries,
  timeLeft,
  batteryLeft,
  blockedRoads,
  trafficRoads
) {
  let bestReward = 0;
  let bestSeq = [];
  let nodesExplored = 0;

  function dfs(currNode, elapsed, batUsed, reward, used, seq) {
    nodesExplored++;
    if (reward > bestReward) {
      bestReward = reward;
      bestSeq = [...seq];
    }

    for (let i = 0; i < pendingDeliveries.length; i++) {
      if (used[i]) continue;
      const d = pendingDeliveries[i];
      const route = findShortestPath(
        nodes,
        roads,
        currNode,
        d.nodeId,
        blockedRoads,
        trafficRoads
      );
      if (!route.reachable) continue;
      const nextTime = elapsed + route.totalTime;
      const nextBat = batUsed + route.totalBattery;

      // Pruning: deadline, remaining time, or battery exceeded
      if (nextTime > d.deadline || nextTime > timeLeft || nextBat > batteryLeft) continue;

      used[i] = true;
      seq.push(d);
      dfs(d.nodeId, nextTime, nextBat, reward + d.reward, used, seq);
      seq.pop();
      used[i] = false;
    }
  }

  dfs(startNodeId, 0, 0, 0, new Array(pendingDeliveries.length).fill(false), []);
  return { bestReward, sequence: bestSeq, nodesExplored };
}

/**
 * 7. Efficiency Comparison: Faster DAA Approaches vs. Slower Naive Approaches
 */
export function runEfficiencyComparison(
  nodes,
  roads,
  courierNodeId,
  pendingDeliveries,
  timeLeft,
  batteryLeft,
  blockedRoads,
  trafficRoads
) {
  // 1) DP O(nT) vs Brute-Force O(2^n)
  const t0 = performance.now();
  const dpRes = dpOptimalBatch(
    nodes,
    roads,
    courierNodeId,
    pendingDeliveries,
    timeLeft,
    blockedRoads,
    trafficRoads
  );
  const dpMs = performance.now() - t0;

  const t1 = performance.now();
  const n = pendingDeliveries.length;
  let bfBest = 0;
  const totalSubsets = 1 << Math.min(n, 15);
  const costs = pendingDeliveries.map((d) => {
    const r = findShortestPath(nodes, roads, courierNodeId, d.nodeId, blockedRoads, trafficRoads);
    return r.reachable ? r.totalTime : Infinity;
  });
  for (let mask = 0; mask < totalSubsets; mask++) {
    let sumT = 0;
    let sumR = 0;
    for (let i = 0; i < Math.min(n, 15); i++) {
      if (mask & (1 << i)) {
        sumT += costs[i];
        sumR += pendingDeliveries[i].reward;
      }
    }
    if (sumT <= timeLeft && sumR > bfBest) bfBest = sumR;
  }
  const bfMs = performance.now() - t1;

  // 2) Min-Heap O(log n) vs Full Queue Re-sort O(n log n)
  const heap = new MinHeap((a, b) => a.deadline - b.deadline);
  pendingDeliveries.forEach((d) => heap.push(d));
  const urgentOrder = heap.peek();

  // 3) Backtracking vs Arrival Order (FCFS)
  const btRes = backtrackDeliverySequence(
    nodes,
    roads,
    courierNodeId,
    pendingDeliveries,
    timeLeft,
    batteryLeft,
    blockedRoads,
    trafficRoads
  );

  let fcfsReward = 0;
  let fcfsNode = courierNodeId;
  let fcfsTime = 0;
  let fcfsBat = 0;
  for (const d of pendingDeliveries) {
    const r = findShortestPath(nodes, roads, fcfsNode, d.nodeId, blockedRoads, trafficRoads);
    if (!r.reachable) break;
    if (fcfsTime + r.totalTime <= d.deadline && fcfsTime + r.totalTime <= timeLeft && fcfsBat + r.totalBattery <= batteryLeft) {
      fcfsTime += r.totalTime;
      fcfsBat += r.totalBattery;
      fcfsReward += d.reward;
      fcfsNode = d.nodeId;
    }
  }

  return {
    dp: { reward: dpRes.maxReward, timeMs: dpMs.toFixed(3), complexity: 'O(n · T)' },
    bruteForce: { reward: bfBest, timeMs: bfMs.toFixed(3), complexity: 'O(2ⁿ)', subsets: totalSubsets },
    heap: { topOrder: urgentOrder?.id || '-', complexity: 'O(log n)' },
    resort: { complexity: 'O(n log n) per turn' },
    backtracking: { reward: btRes.bestReward, seq: btRes.sequence.map((d) => d.id).join(' → ') || 'None' },
    fcfs: { reward: fcfsReward },
  };
}
