/**
 * Chapter 3: Min-Heap (Binary Heap) — O(1) peek, O(log n) push/pop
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
 * Chapter 2 (Divide & Conquer): Merge Sort deliveries by earliest deadline — O(n log n)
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
 * Chapter 5 (Dynamic Programming): 0/1 Knapsack — Max reward within Fleet Window T — O(n * T)
 * Uses O(1) Floyd-Warshall distance lookups.
 */
export function dpKnapsackOrders(floydMatrix, courierNodeId, pendingDeliveries, timeLeft) {
  const T = Math.max(0, Math.floor(timeLeft));
  const items = pendingDeliveries.map((d) => {
    const cost = floydMatrix.dist[courierNodeId][d.nodeId];
    return {
      delivery: d,
      weight: cost <= d.deadline ? cost : Infinity,
    };
  });

  const n = items.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(T + 1).fill(0));

  for (let i = 1; i <= n; i++) {
    const { weight, delivery } = items[i - 1];
    for (let t = 0; t <= T; t++) {
      dp[i][t] = dp[i - 1][t];
      if (weight <= t) {
        dp[i][t] = Math.max(dp[i][t], dp[i - 1][t - weight] + delivery.reward);
      }
    }
  }

  const chosenIds = [];
  let t = T;
  for (let i = n; i >= 1; i--) {
    if (dp[i][t] !== dp[i - 1][t]) {
      chosenIds.unshift(items[i - 1].delivery.id);
      t -= items[i - 1].weight;
    }
  }

  return { maxReward: dp[n][T], chosenIds };
}

/**
 * Chapter 6 (Backtracking): Find valid delivery tour meeting all deadlines & battery
 * Uses O(1) Floyd-Warshall all-pairs distance & battery lookups.
 */
export function backtrackTour(
  floydMatrix,
  startNodeId,
  pendingDeliveries,
  timeLeft,
  batteryLeft
) {
  const candidates = pendingDeliveries.slice(0, 7);
  let bestReward = 0;
  let bestSeq = [];

  function dfs(currNode, elapsed, batUsed, reward, used, seq) {
    if (reward > bestReward) {
      bestReward = reward;
      bestSeq = [...seq];
    }

    for (let i = 0; i < candidates.length; i++) {
      if (used[i]) continue;
      const d = candidates[i];
      const travelTime = floydMatrix.dist[currNode][d.nodeId];
      const travelBat = floydMatrix.bat[currNode][d.nodeId];
      if (travelTime === Infinity) continue;

      const nextTime = elapsed + travelTime;
      const nextBat = batUsed + travelBat;

      // Prune branch if deadline, fleet window, or battery is exceeded
      if (nextTime > d.deadline || nextTime > timeLeft || nextBat > batteryLeft) continue;

      used[i] = true;
      seq.push(d);
      dfs(d.nodeId, nextTime, nextBat, reward + d.reward, used, seq);
      seq.pop();
      used[i] = false;
    }
  }

  dfs(startNodeId, 0, 0, 0, new Array(candidates.length).fill(false), []);
  return { bestReward, sequence: bestSeq };
}

/**
 * Syllabus Comparison: DP O(nT) vs Brute-Force O(2^n), Min-Heap O(log n) vs O(n^2) Sort
 */
export function runSyllabusComparison(floydMatrix, courierNodeId, pendingDeliveries, timeLeft) {
  const t0 = performance.now();
  const dpRes = dpKnapsackOrders(floydMatrix, courierNodeId, pendingDeliveries, timeLeft);
  const dpMs = performance.now() - t0;

  // Brute-force subset check (Chapter 2)
  const t1 = performance.now();
  const n = Math.min(pendingDeliveries.length, 15);
  let bfBest = 0;
  const costs = pendingDeliveries.slice(0, n).map((d) => {
    const cost = floydMatrix.dist[courierNodeId][d.nodeId];
    return cost <= d.deadline ? cost : Infinity;
  });
  for (let mask = 0; mask < (1 << n); mask++) {
    let sumT = 0;
    let sumR = 0;
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) {
        sumT += costs[i];
        sumR += pendingDeliveries[i].reward;
      }
    }
    if (sumT <= timeLeft && sumR > bfBest) bfBest = sumR;
  }
  const bfMs = performance.now() - t1;

  // Min-Heap urgent order (Chapter 3)
  const heap = new MinHeap((a, b) => a.deadline - b.deadline);
  pendingDeliveries.forEach((d) => heap.push(d));

  return {
    dp: { reward: dpRes.maxReward, timeMs: dpMs.toFixed(3) },
    bruteForce: { reward: bfBest, timeMs: bfMs.toFixed(3) },
    heapTop: heap.peek()?.id || '-',
  };
}
