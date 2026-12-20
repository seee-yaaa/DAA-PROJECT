# Clockwork Courier — Algorithms, Complexity & Benchmark Comparisons

This document consolidates the algorithm designs, pseudocode, data-structure justifications, complexity analyses, modeling limitations, and empirical `-O2` benchmark results for all production algorithms and comparison baselines in `engine/`.

---

## 1. Complexity Summary

| Algorithm | Role | Source | Time Complexity | Auxiliary Space |
|---|---|---|---|---|
| **Merge Sort** | Production dispatch-board sorting | [`MergeSort.cpp`](../engine/src/MergeSort.cpp) | $\Theta(n \log n)$ | $O(n)$ |
| **Insertion Sort** | Sorting comparison baseline | [`InsertionSort.cpp`](../engine/src/InsertionSort.cpp) | $O(n)$ best, $\Theta(n^2)$ avg/worst | $O(1)$ in-place on copy |
| **Greedy** | Next-delivery recommendation heuristic | [`Greedy.cpp`](../engine/src/Greedy.cpp) | $O((V + E)\log V + R)$ | $O(V + E)$ |
| **Dynamic Programming** | Fixed-cost 2-resource candidate subset | [`DynamicProgramming.cpp`](../engine/src/DynamicProgramming.cpp) | $O((V + E)\log V + R \cdot T \cdot B)$ | $O(R \cdot T \cdot B)$ |
| **Exhaustive Subset Search** | Subset comparison baseline ($R \le 22$) | [`ExhaustiveSubset.cpp`](../engine/src/ExhaustiveSubset.cpp) | $O((V + E)\log V + 2^R)$ | $O(V + E + 2^R)$ |
| **Backtracking (Pruned)** | Route-dependent sequence validation ($R \le 10$) | [`Backtracking.cpp`](../engine/src/Backtracking.cpp) | $O(R \cdot (V+E)\log V + R!)$ worst | $O(R \cdot V + R^2)$ |
| **Unpruned Backtracking** | Sequence search baseline ($R \le 10$) | [`UnprunedBacktracking.cpp`](../engine/src/UnprunedBacktracking.cpp) | $O(R \cdot (V+E)\log V + R!)$ | $O(R \cdot V + R^2)$ |
| **Dijkstra (Min-PQ)** | Production shortest-time route (Policy A) | [`Dijkstra.cpp`](../engine/src/Dijkstra.cpp) | $O((V + E)\log V)$ | $O(V + E)$ |
| **Dijkstra (Linear Scan)** | Shortest-path comparison baseline | [`DijkstraLinearScan.cpp`](../engine/src/DijkstraLinearScan.cpp) | $O(V^2 + E)$ | $O(V + E)$ |

> **Important Modeling Boundaries:**
> - **Dynamic Programming** solves a **fixed-cost** candidate-subset problem; it does **not** validate an executable delivery sequence or order-dependent deadlines.
> - **Backtracking** validates **route-dependent** delivery sequences using actual inter-destination travel times, service times, inclusive deadlines, and combined `(routeEnergy + estimatedEnergy)` battery budgets.
> - **Dijkstra (Policy A)** minimizes **travel time** over open roads and accumulates energy along that fastest route; it does **not** search for a slower, lower-energy alternative.
> - **Greedy** is a local urgency-and-reward heuristic and does **not** guarantee globally optimal shift selection.
> - **Backtracking pruning** reduces explored nodes in constrained/prunable inputs, **without** changing its factorial $O(R!)$ worst-case complexity.

---

## 2. Algorithm Designs & Pseudocode

### 2.1 Divide & Conquer: Merge Sort vs. Insertion Sort

**Problem:** Order a batch of `DeliveryRequest` records deterministically by `shouldComeBefore(a, b)`: earlier `deadline`, then higher `reward`, then lower `id`, preserving stability for equal keys without mutating the caller's vector.

#### Merge Sort Pseudocode
```text
MERGE-SORT(A, left, right, scratch):
  if left >= right: return
  mid <- left + (right - left) / 2
  MERGE-SORT(A, left, mid, scratch)
  MERGE-SORT(A, mid + 1, right, scratch)
  MERGE(A, left, mid, right, scratch)

MERGE(A, left, mid, right, scratch):
  i <- left, j <- mid + 1, k <- left
  while i <= mid and j <= right:
    comparisons <- comparisons + 1
    if not shouldComeBefore(A[j], A[i]):   // keeps left element on ties -> stable
      scratch[k] <- A[i]; i <- i + 1
    else:
      scratch[k] <- A[j]; j <- j + 1
    k <- k + 1
  copy remaining elements of A[i..mid] and A[j..right] into scratch
  copy scratch[left..right] back into A[left..right]
```

#### Insertion Sort Pseudocode (Baseline)
```text
INSERTION-SORT(A):
  for i <- 1 to n - 1:
    key <- move(A[i]); elementMoves <- elementMoves + 1
    j <- i
    while j > 0:
      comparisons <- comparisons + 1
      if not shouldComeBefore(key, A[j - 1]): break   // stable on ties
      A[j] <- move(A[j - 1]); elementMoves <- elementMoves + 1
      j <- j - 1
    A[j] <- move(key); elementMoves <- elementMoves + 1
```

- **Data Structures & Justification:** Contiguous `std::vector<DeliveryRequest>` provides cache-friendly sequential access; Merge Sort pre-allocates one $O(n)$ scratch buffer instead of allocating per merge call.
- **Correctness & Stability:** Both algorithms use `!shouldComeBefore(right, left)` / `!shouldComeBefore(key, A[j-1])`, ensuring equal-key items never swap past earlier elements.

---

### 2.2 Greedy Next-Delivery Recommendation

**Problem:** Given `Graph`, `CourierState`, and `requests`, recommend one feasible `Pending` delivery maximizing:
$$\text{urgency} = 1 + \frac{1}{1 + \max(0,\; \text{deadline} - \text{currentTime})}, \qquad \text{priorityScore} = \frac{\text{reward} \times \text{urgency}}{\max(1,\; \text{totalTime} + \lambda \cdot \text{totalEnergy})}$$
with default $\lambda = 0.5$. Ties within $10^{-9}$ break by earlier `deadline` $\rightarrow$ higher `reward` $\rightarrow$ lower `id`.

#### Greedy Pseudocode
```text
GREEDY-RECOMMEND(graph, courier, requests, lambda):
  dijkstra <- RUN-DIJKSTRA(graph, courier.currentNode)
  best <- null
  for req in requests:
    if req.status != Pending or not valid(req.destinationNode): continue
    travelTime <- dijkstra.dist[req.destinationNode]
    if travelTime == -1: continue
    totalTime <- travelTime + req.serviceTime
    totalEnergy <- dijkstra.energyTo[req.destinationNode] + req.estimatedEnergy
    if totalTime > courier.remainingTime: continue
    if courier.currentTime + totalTime > req.deadline: continue
    if totalEnergy > courier.remainingBattery: continue
    score <- computePriorityScore(req, courier.currentTime, totalTime, totalEnergy, lambda)
    if best == null or isBetterCandidate(req, score, best):
      best <- req
  if best != null: reconstruct path from dijkstra.parent
  return recommendation
```

- **Data Structures & Justification:** Single `DijkstraResult` reuses $O(V)$ `dist`, `parent`, and `energyTo` arrays across all $R$ requests instead of running Dijkstra $R$ times.
- **Limitation:** Locally greedy choices can consume time/battery needed for a higher-reward multi-delivery subset.

---

### 2.3 Dynamic Programming vs. Exhaustive Subset Search

**Problem:** Select a subset of `Pending` requests maximizing $\sum \text{reward}_i$ subject to $\sum (\text{travelTime}_i + \text{serviceTime}_i) \le T$ (`remainingTime`) and $\sum \text{estimatedEnergy}_i \le B$ (`remainingBattery`), where `travelTime_i` is measured from `courier.currentNode`.

#### Dynamic Programming Pseudocode
```text
SELECT-CANDIDATE-SUBSET-DP(graph, courier, requests):
  validate budgets, unique IDs, non-negative costs, and RUN-DIJKSTRA(graph, courier.currentNode)
  filter Pending reachable requests fitting individually within T and B -> items[0..R-1]
  sort items by id ascending
  verify (R + 1) * (T + 1) * (B + 1) <= 5,000,000 (overflow-safe division checks)
  DP[0..R][0..T][0..B] <- 0  (flattened 1D vector<long long>)
  for i <- 1 to R:
    for t <- 0 to T:
      for b <- 0 to B:
        best <- DP[i-1][t][b]
        if items[i-1].timeCost <= t and items[i-1].energyCost <= b:
          incl <- items[i-1].reward + DP[i-1][t - items[i-1].timeCost][b - items[i-1].energyCost]
          if incl > best: best <- incl   // strict '>' excludes ties / zero-reward items
        DP[i][t][b] <- best
  reconstruct selectedRequestIds from DP[R][T][B] back to DP[0]
```

#### Exhaustive Subset Search Pseudocode (Baseline, $R \le 22$)
```text
SELECT-CANDIDATE-SUBSET-EXHAUSTIVE(graph, courier, requests):
  perform identical validation, Dijkstra filtering, and id-ascending sort -> items[0..R-1]
  if R > 22: return invalidInput
  subReward[0] <- 0, subTime[0] <- 0, subEnergy[0] <- 0
  bestReward <- 0, bestMask <- 0, subsetsEvaluated <- 1
  for i <- 0 to R - 1:
    bit <- 1ULL << i
    for prev <- 0 to bit - 1:
      mask <- bit | prev
      subReward[mask] <- subReward[prev] + items[i].reward
      subTime[mask]   <- subTime[prev]   + items[i].timeCost
      subEnergy[mask] <- subEnergy[prev] + items[i].energyCost
      subsetsEvaluated <- subsetsEvaluated + 1
      if subTime[mask] <= T and subEnergy[mask] <= B and subReward[mask] > bestReward:
        bestReward <- subReward[mask]; bestMask <- mask
  extract items[i].id for set bits in bestMask
```

- **Data Structures & Justification:** Flattened 1D `std::vector<long long>` in DP avoids pointer-chasing and prevents reward overflow; incremental bitmask arrays in Exhaustive Search evaluate each subset in $O(1)$ amortized work.
- **Tie-Breaking Equivalence:** Visiting masks `0..2^R - 1` in ascending numerical order with strict `>` selects the minimum-bitmask optimal subset, matching DP's strict `>` exclusion of higher-ID items on ties.

---

### 2.4 Backtracking (Pruned) vs. Unpruned Backtracking

**Problem:** Given up to $R \le 10$ `Pending` candidates, find a feasible ordered sequence maximizing total reward where every transition `(from -> i)` satisfies reachability, `travelTime + serviceTime <= remainingTime`, `currentTime + stepTime <= deadline`, and `routeEnergy + estimatedEnergy <= remainingBattery`. Ties break by higher reward $\rightarrow$ shorter sequence $\rightarrow$ lexicographically smaller ID sequence.

#### Pruned Backtracking Pseudocode
```text
BACKTRACK-PRUNED(ctx, fromIdx, curTime, remTime, remBat, curReward, remPossible, visited, seq):
  recursiveCalls <- recursiveCalls + 1
  if isBetterSequence(curReward, seq, bestReward, bestSeq):
    update bestReward, bestSeq, totalTimeUsed, totalEnergyUsed
  if curReward + remPossible < bestReward:     // safe B&B upper bound (strict '<' keeps ties)
    prunedBranches <- prunedBranches + 1; return
  for i <- 0 to n - 1:
    if visited[i]: continue
    leg <- ctx.legCache[fromIdx][i]
    if not leg.reachable or stepTime > remTime or curTime + stepTime > req.deadline
       or leg.routeEnergy + req.estimatedEnergy > remBat:
      prunedBranches <- prunedBranches + 1; continue
    visited[i] <- true; seq.push_back(req.id)
    BACKTRACK-PRUNED(ctx, i + 1, curTime + stepTime, remTime - stepTime,
                     remBat - combinedEnergy, curReward + req.reward,
                     remPossible - req.reward, visited, seq)
    seq.pop_back(); visited[i] <- false
```

#### Unpruned Backtracking Pseudocode (Baseline)
```text
BACKTRACK-UNPRUNED(ctx, fromIdx, prefixFeasible, elapsedTime, usedTime, usedEnergy, curReward, visited, seq):
  recursiveCalls <- recursiveCalls + 1
  if prefixFeasible and isBetterSequence(curReward, seq, bestReward, bestSeq):
    update bestReward, bestSeq, totalTimeUsed, totalEnergyUsed
  for i <- 0 to n - 1:
    if visited[i]: continue
    update nextFeasible, nextElapsedTime, nextUsedTime, nextUsedEnergy in long long
    // No early return or continue on infeasibility / B&B bound; prunedBranches stays 0
    visited[i] <- true; seq.push_back(req.id)
    BACKTRACK-UNPRUNED(ctx, i + 1, nextFeasible, nextElapsedTime, nextUsedTime, nextUsedEnergy,
                       curReward + req.reward, visited, seq)
    seq.pop_back(); visited[i] <- false
```

- **Data Structures & Justification:** A precomputed $(n + 1) \times n$ `legCache` (populated by at most $n + 1$ Dijkstra runs) turns every recursive transition check into $O(1)$ lookup.

---

### 2.5 Priority-Queue Dijkstra vs. Linear-Scan Dijkstra

**Problem:** Compute single-source shortest travel-time paths over open undirected roads with non-negative weights (Policy A), accumulating `energyCost` along the chosen shortest-time path.

#### Priority-Queue Dijkstra Pseudocode
```text
DIJKSTRA-PQ(graph, source):
  dist[0..V-1] <- INF; parent[0..V-1] <- -1; energyTo[0..V-1] <- 0
  dist[source] <- 0; pq.push((0, source))
  while pq not empty:
    (d, u) <- pq.pop()
    if d != dist[u]: continue                 // discard stale entry
    for edge in graph.getNeighbors(u):
      if not edge.open or d > INF - edge.travelTime: continue
      if d + edge.travelTime < dist[edge.to]:
        dist[edge.to] <- d + edge.travelTime
        parent[edge.to] <- u
        energyTo[edge.to] <- energyTo[u] + edge.energyCost
        pq.push((dist[edge.to], edge.to))
```

#### Linear-Scan Dijkstra Pseudocode (Baseline)
```text
DIJKSTRA-LINEAR-SCAN(graph, source):
  dist[0..V-1] <- INF; parent[0..V-1] <- -1; energyTo[0..V-1] <- 0; visited[0..V-1] <- false
  dist[source] <- 0
  for iter <- 0 to V - 1:
    u <- unvisited vertex with strictly smallest dist[u] < INF
    if u == -1: break
    visited[u] <- true
    for edge in graph.getNeighbors(u):
      if not edge.open or dist[u] > INF - edge.travelTime: continue
      if dist[u] + edge.travelTime < dist[edge.to]:
        dist[edge.to] <- dist[u] + edge.travelTime
        parent[edge.to] <- u
        energyTo[edge.to] <- energyTo[u] + edge.energyCost
```

---

## 3. Benchmark Methodology & Measured Results

All four benchmarks were compiled with `g++ -std=c++17 -O2 -Wall -Wextra -Wpedantic -Werror` (GCC 16.2.0), verified full correctness equivalence **before** timing, excluded dataset/graph generation from timed regions, used `std::chrono::steady_clock` with warm-up + median per-call microseconds, and consumed outputs via `checksumSink`.

> **Fairness Caveat:** Algorithm-specific counters (`mergeOperations` vs. `elementMoves`, `DpStates` vs. `ExhSubsets`, `PrunedCalls` vs. `PrunedBranches`) measure distinct kinds of work and are reported separately.

### 3.1 Merge Sort vs. Insertion Sort ([`benchmark_sorting.cpp`](../engine/src/benchmark_sorting.cpp))
*Config: `seed=42`, `trials=9`, adaptive iterations.*

| Dataset | N | Merge (us) | Insertion (us) | MergeCmp | MergeOps | InsCmp | InsMoves | Match |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| random | 10 | 0.314 | 0.170 | 22 | 9 | 30 | 42 | PASS |
| random | 100 | 3.487 | 8.588 | 541 | 99 | 2620 | 2723 | PASS |
| random | 1000 | 88.117 | 720.600 | 8687 | 999 | 254333 | 255337 | PASS |
| random | 5000 | 982.140 | 17823.080 | 55177 | 4999 | 6349851 | 6354860 | PASS |
| sorted | 10 | 0.341 | 0.093 | 19 | 9 | 9 | 18 | PASS |
| sorted | 100 | 2.588 | 0.420 | 356 | 99 | 99 | 198 | PASS |
| sorted | 1000 | 89.170 | 4.437 | 5044 | 999 | 999 | 1998 | PASS |
| sorted | 5000 | 401.540 | 44.520 | 32004 | 4999 | 4999 | 9998 | PASS |
| reverse_sorted | 10 | 0.273 | 0.201 | 15 | 9 | 45 | 63 | PASS |
| reverse_sorted | 100 | 2.464 | 13.242 | 316 | 99 | 4950 | 5148 | PASS |
| reverse_sorted | 1000 | 92.280 | 1353.910 | 4932 | 999 | 499500 | 501498 | PASS |
| reverse_sorted | 5000 | 386.740 | 34721.080 | 29804 | 4999 | 12497500 | 12507498 | PASS |

**Interpretation:** Insertion Sort wins at `N=10` and on already-sorted inputs ($O(n)$ best case), while Merge Sort's $\Theta(n \log n)$ scaling dominates on `random` (`18.1x` faster at `N=5000`) and `reverse_sorted` (`89.8x` faster at `N=5000`).

### 3.2 Dynamic Programming vs. Exhaustive Subset Search ([`benchmark_dp.cpp`](../engine/src/benchmark_dp.cpp))
*Config: `seed=42`, 10-node graph, `T=60`, `B=45`, `trials=7` (`5` for Exh `N>=20`).*

| N | DP (us) | Exhaustive (us) | DP Reward | Exh Reward | DpStates | ExhSubsets | SelSz | Match |
|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 5 | 31.42 | 2.69 | 420 | 420 | 14030 | 32 | 5 | PASS |
| 10 | 47.39 | 10.83 | 585 | 585 | 28060 | 1024 | 7 | PASS |
| 14 | 81.09 | 153.42 | 659 | 659 | 39284 | 16384 | 7 | PASS |
| 18 | 174.35 | 3059.08 | 733 | 733 | 50508 | 262144 | 8 | PASS |
| 20 | 252.84 | 9969.30 | 747 | 747 | 56120 | 1048576 | 8 | PASS |
| 22 | 177.82 | 38121.40 | 862 | 862 | 61732 | 4194304 | 8 | PASS |

**Interpretation:** For tiny `N <= 10`, $2^N$ is smaller than $N \cdot (T+1)(B+1)$, so Exhaustive is faster. Beyond `N=14`, $O(2^N)$ explodes (`38,121.40 us` at `N=22`), while DP scales linearly in `N` for fixed `(T, B)` (`177.82 us` at `N=22`, `~214x` faster).

### 3.3 Pruned vs. Unpruned Backtracking ([`benchmark_backtracking.cpp`](../engine/src/benchmark_backtracking.cpp))
*Config: `seed=42`, 8-node graph, `trials=7/5/3`.*

| Regime | N | Pruned (us) | Unpruned (us) | PrunedCalls | PrunedBranches | UnprunedCalls | Reward | Match |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| pruning_effective | 3 | 6.67 | 5.46 | 10 | 4 | 16 | 267 | PASS |
| pruning_effective | 5 | 10.09 | 14.65 | 51 | 76 | 326 | 306 | PASS |
| pruning_effective | 7 | 13.25 | 221.90 | 204 | 621 | 13700 | 254 | PASS |
| pruning_effective | 8 | 19.23 | 1582.70 | 544 | 1928 | 109601 | 419 | PASS |
| pruning_effective | 9 | 26.35 | 15987.30 | 734 | 3310 | 986410 | 420 | PASS |
| pruning_less_effective | 3 | 2.40 | 2.31 | 16 | 0 | 16 | 0 | PASS |
| pruning_less_effective | 5 | 9.37 | 9.33 | 326 | 0 | 326 | 0 | PASS |
| pruning_less_effective | 7 | 232.96 | 227.54 | 13700 | 0 | 13700 | 0 | PASS |
| pruning_less_effective | 8 | 1944.10 | 1884.90 | 109601 | 0 | 109601 | 0 | PASS |
| pruning_less_effective | 9 | 18707.60 | 26291.30 | 986410 | 0 | 986410 | 0 | PASS |

**Interpretation:** In `pruning_effective`, pruning cuts `N=9` calls from `986,410` to `734` (`~607x` faster in this run). In `pruning_less_effective` (loose budgets + zero rewards), `PrunedBranches == 0` and both explore the full `986,410`-node tree, confirming pruning does not alter worst-case factorial complexity.

### 3.4 Priority-Queue Dijkstra vs. Linear-Scan Dijkstra ([`benchmark_dijkstra.cpp`](../engine/src/benchmark_dijkstra.cpp))
*Config: `seed=42`, connected undirected graphs, `trials=9/7/5`.*

| Regime | V | E | Density | PQ (us) | Linear (us) | Match |
|---|---:|---:|---:|---:|---:|---|
| sparse | 50 | 100 | 0.082 | 3.27 | 3.44 | PASS |
| sparse | 150 | 300 | 0.027 | 8.06 | 27.11 | PASS |
| sparse | 300 | 600 | 0.013 | 14.46 | 103.04 | PASS |
| sparse | 600 | 1200 | 0.007 | 29.35 | 403.40 | PASS |
| medium | 50 | 306 | 0.250 | 4.41 | 3.75 | PASS |
| medium | 150 | 2793 | 0.250 | 22.45 | 33.53 | PASS |
| medium | 300 | 11212 | 0.250 | 65.23 | 132.42 | PASS |
| medium | 600 | 44925 | 0.250 | 387.65 | 555.55 | PASS |
| dense | 50 | 918 | 0.749 | 8.11 | 6.26 | PASS |
| dense | 150 | 8381 | 0.750 | 43.34 | 49.79 | PASS |
| dense | 300 | 33637 | 0.750 | 171.52 | 199.43 | PASS |
| dense | 600 | 134775 | 0.750 | 764.70 | 804.77 | PASS |

**Interpretation:** On sparse graphs (`E = 2V`), PQ Dijkstra's $O((V+E)\log V)$ strongly outperforms Linear Scan's $O(V^2+E)$ (`13.7x` faster at `V=600`). As density grows toward $E = \Theta(V^2)$, the gap narrows because $O(V^2)$ avoids heap overhead (at `V=50` medium/dense, Linear Scan is slightly faster due to tiny `V` constant factors).
