# City Graph and Dijkstra's Shortest-Path Algorithm

## 1. What a Graph Is in Clockwork Courier

In **Clockwork Courier: The City Never Waits**, the city of Chronopolis is modeled as a weighted undirected graph `G = (V, E)`:
- **Vertices (`V`):** City intersections, indexed `0` to `V - 1`.
- **Edges (`E`):** Bidirectional roads connecting pairs of intersections. Each road stores:
  - `travelTime`: non-negative time cost to traverse the road.
  - `energyCost`: non-negative battery cost to traverse the road.
  - `open`: availability flag (`true` if open, `false` if blocked by a road event).

## 2. Why We Use an Adjacency List

We represent the graph using `std::vector<std::vector<Edge>>` instead of an adjacency matrix:
- Road networks are **sparse** (each intersection connects to only a few neighboring intersections, so `E` is much smaller than `V²`).
- An adjacency list uses `O(V + E)` memory instead of `O(V²)` for a matrix.
- Iterating over outgoing roads from a vertex `u` in Dijkstra's algorithm visits only `deg(u)` neighbors rather than scanning all `V` vertices.
- Blocking or restoring a road only updates the two corresponding `Edge` entries in `adj_[u]` and `adj_[v]`.

## 3. What Dijkstra's Algorithm Does (Policy A)

Dijkstra's algorithm computes the **minimum-travel-time** path from a source intersection `s` to all reachable intersections (or a specific destination `d`) over currently open roads with non-negative `travelTime` weights.

Following **Policy A** from the project blueprint:
- Dijkstra optimizes **only `travelTime`**.
- Unavailable (`open == false`) roads are skipped.
- If no path of open roads connects `source` to `destination`, `RouteResult::reachable` is `false`.
- **Important:** Dijkstra does *not* find a minimum-energy route or solve a multi-constraint (time + energy) shortest-path problem. A slower route that uses less battery may exist, which is outside the Policy A model.

## 4. Why We Use a Min-Priority Queue

We use `std::priority_queue<std::pair<int, int>, std::vector<std::pair<int, int>>, std::greater<std::pair<int, int>>>`:
- Each entry stores `(currentTravelTime, vertex)`.
- Using `std::greater` turns `std::priority_queue` into a **min-heap**, so the unsettled vertex with the smallest tentative travel time is always extracted in `O(log V)` time instead of scanning all `V` vertices in `O(V)` time.
- Stale heap entries (`currentDist != dist[u]`) are discarded immediately on pop.
- **Deterministic tie-breaking:** When two paths have equal travel time, `std::greater` pops smaller vertex indices first, and relaxation uses strict `<` (`newDist < dist[v]`), ensuring reproducible paths across runs.

## 5. How Route Reconstruction Works

During relaxation, whenever a shorter path to `edge.to` via `u` is found, we record `parent[edge.to] = u`.  
Once Dijkstra finishes:
1. If `dist[destination] == -1`, the destination is unreachable.
2. Otherwise, we start at `v = destination` and follow `v = parent[v]` until `v == -1` (reaching `source`).
3. Reversing that collected sequence yields the ordered vertex path from `source` to `destination`.

## 6. How Energy Consumption Is Calculated

While relaxing edges in `runDijkstra`, we maintain `energyTo[v]`:
- `energyTo[source] = 0`
- Whenever `newDist < dist[edge.to]`, we set `energyTo[edge.to] = energyTo[u] + edge.energyCost`.

Thus, `RouteResult::totalEnergy` is the exact sum of `energyCost` values along the selected minimum-travel-time route.

## 7. Time Complexity

With an adjacency list and binary heap (`std::priority_queue`):

- **Time Complexity:** `O((V + E) log V)`
  - **`V`**: number of intersections (vertices) in the city graph.
  - **`E`**: number of roads (edges) in the city graph.
  - Each vertex is settled once, and each edge relaxation pushes at most one entry into the heap of size at most `O(E)` (and since `E <= V²`, `log E = O(log V)`).
- Route reconstruction for a single destination takes `O(V)` time, which is dominated by `O((V + E) log V)`.

## 8. Space Complexity

- **Space Complexity:** `O(V + E)`
  - Adjacency list storage: `O(V + E)`.
  - `dist`, `parent`, and `energyTo` arrays: `O(V)` each.
  - Priority queue: `O(E)` in the worst case.

## 9. Unit Test Cases and Actual Results

Compiled with:
```powershell
g++ -std=c++17 -Wall -Wextra -I engine/include engine/src/Graph.cpp engine/src/Dijkstra.cpp engine/tests/test_main.cpp -o engine/tests/run_tests.exe
```

Executed via `.\engine\tests\run_tests.exe` (GCC 16.2.0):

| Test ID | Test Case | Expected Behaviour | Actual Result | Status |
|---|---|---|---|---|
| Test 1 | Basic shortest path | Minimum-time path `0 -> 2 -> 1 -> 3 -> 4` (time `11`, energy `9`) | Matched expected path, time, and energy | Passed |
| Test 2 | Direct vs. indirect route | Chooses faster indirect path `0 -> 1 -> 2` (time `9`) over direct (`15`) | Matched `0 -> 1 -> 2` (time `9`, energy `7`) | Passed |
| Test 3 | Unreachable destination | Disconnected component returns `reachable = false` and empty path | Returned `reachable = false` and empty path | Passed |
| Test 4 | Blocked road | Ignores blocked road `(1, 3)` and detours via `0 -> 2 -> 3` (time `10`) | Detoured via `0 -> 2 -> 3` (time `10`, energy `6`) | Passed |
| Test 5 | Restored road | Uses restored road `(1, 3)` again (`0 -> 1 -> 3`, time `4`) | Returned `0 -> 1 -> 3` (time `4`, energy `2`) | Passed |
| Test 6 | Energy calculation (Policy A) | Selects faster path (`time = 6, energy = 12`) over slower lower-energy path (`time = 10, energy = 3`) | Returned `0 -> 1 -> 2` (time `6`, energy `12`) | Passed |
| Test 7 | Invalid vertex & input validation | Rejects out-of-range vertices, self-loops, negative weights, duplicate roads | All invalid operations returned `false` / `reachable = false` | Passed |
| Test 8 | Source equals destination | Returns `{source}` with `0` travel time and `0` energy | Returned `{1}`, time `0`, energy `0` | Passed |
| Test 9 | Equal travel-time alternatives | Deterministically picks `0 -> 1 -> 3` over `0 -> 2 -> 3` on equal time (`8`) | Consistently returned `0 -> 1 -> 3` | Passed |
| Test 10 | Zero-weight road | Handles `0` travel-time edge `(0, 1)` and returns `0 -> 1 -> 2` (time `3`) | Returned `0 -> 1 -> 2` (time `3`, energy `3`) | Passed |
