# Clockwork Courier: The City Never Waits — DAA Project Report

## 1. Abstract
**Clockwork Courier: The City Never Waits** is a turn-based delivery strategy game built for Design and Analysis of Algorithms (DAA). A courier operates across a weighted, dynamic city road network (`G = (V, E)`) under finite shift time, battery capacity, delivery deadlines, and road closures. The C++17 algorithm engine integrates four core algorithmic paradigms—Divide and Conquer (Merge Sort), Greedy heuristic selection, Dynamic Programming (2-resource 0/1 Knapsack), and Backtracking with Branch-and-Bound—supported by Dijkstra's shortest-path algorithm (Policy A). These algorithms are exposed via a JSON CLI bridge to a TypeScript/Express REST API and a React + Redux Toolkit web interface, and empirically evaluated against four independent baselines (`Insertion Sort`, `Exhaustive Subset Search`, `Unpruned Backtracking`, and `Linear-Scan Dijkstra`).

## 2. Introduction
Urban courier dispatch requires balancing route efficiency, deadlines, energy budgets, and dynamic road disruptions. Rather than visualizing isolated algorithms, Clockwork Courier embeds each paradigm directly into player decision-making: organizing incoming requests, recommending a next delivery, estimating an optimal reward subset, and validating route-dependent execution order.

## 3. Problem Definition
Given an undirected weighted graph `G = (V, E)` where edges have non-negative `travelTime`, `energyCost`, and `open` status; a courier state `(currentNode, currentTime, remainingTime, remainingBattery, score)`; and a set of delivery requests `(id, destinationNode, reward, deadline, serviceTime, estimatedEnergy, status)`:
- Select and execute deliveries to maximize total earned `reward` while respecting `remainingTime`, `remainingBattery`, road availability, and inclusive `deadline` constraints.

## 4. Objectives
1. Model a dynamic city road network and courier resource constraints cleanly in C++17.
2. Implement and unit-test Merge Sort, Greedy, Dynamic Programming, Backtracking, and Dijkstra's algorithm.
3. Benchmark each core paradigm against an independent baseline across increasing input sizes and densities.
4. Integrate the C++ engine with a Node.js/Express API and an interactive React frontend.
5. Present clear algorithm insights and modeling trade-offs to the player.

## 5. Functional Requirements
- Create and restore shifts across city maps and difficulty levels (`easy`, `normal`, `hard`).
- Sort pending deliveries deterministically and highlight Greedy, DP, and Backtracking insights.
- Validate delivery acceptance and turn advancement against live shortest routes and combined battery rules.
- Toggle road closures/travel times (`road-event`) and recompute shortest paths dynamically.
- Compute final shift results (`score`, `elapsedTime`, completed/expired/pending counts).

## 6. Non-Functional Requirements
- **Determinism:** Reproducible tie-breaking across all C++ algorithms and fixed-seed (`42`) benchmarks.
- **Safety & Reliability:** Overflow-safe arithmetic, `5,000,000`-state DP cap, `R <= 10` Backtracking cap, `3000ms` C++ process timeout, and MySQL-to-in-memory fallback.
- **Maintainability:** Strict C++17 compilation (`-Wall -Wextra -Wpedantic -Werror`) and TypeScript type checking.

## 7. System Architecture
The application uses a three-tier architecture:
- **React 18 + Vite + Redux Toolkit** (`frontend/`) communicates via `fetch` with
- **Node.js + Express + TypeScript** (`backend/`), which persists state in **MySQL** (with in-memory fallback) and invokes
- **C++17 CLI (`clockwork_engine.exe`)** via `stdin`/`stdout` JSON (`"analyze"` and `"route"` commands).

See [`docs/architecture-and-api.md`](./architecture-and-api.md) for the Mermaid system diagram, turn flowchart, and full endpoint reference.

## 8. Data Structures and Justification

| Data Structure | Where Used | Justification |
|---|---|---|
| Adjacency list (`std::vector<std::vector<Edge>>`) | `Graph` | $O(V + E)$ memory for sparse city road networks; fast neighbor iteration |
| Min-priority queue (`std::priority_queue<pair<int,int>, ..., greater>`) | `Dijkstra` | $O(\log V)$ minimum-distance vertex extraction with deterministic index tie-breaking |
| Contiguous `std::vector<DeliveryRequest>` + scratch buffer | `MergeSort`, `InsertionSort` | Cache-local sequential access; single $O(n)$ scratch allocation avoids per-merge allocations |
| Flattened 1D `std::vector<long long>` | `DynamicProgramming` | Contiguous 3D `DP[i][t][b]` layout prevents reward overflow and enables $O(R)$ reconstruction |
| `std::uint64_t` bitmask tables | `ExhaustiveSubset` | $O(1)$ incremental cost/reward updates per subset for $R \le 22$ |
| Precomputed `(n + 1) x n` `legCache` + `visited` vector | `Backtracking`, `UnprunedBacktracking` | $O(1)$ route time/energy lookup during $O(R!)$ recursive search |
| `std::unordered_set<int>` / `std::unordered_map` | Validation & Dijkstra leg caching | $O(1)$ average duplicate-ID detection and unique-source Dijkstra memoization |

## 9. Algorithm Design and Pseudocode
Complete problem definitions, pseudocode, correctness proofs, and baseline comparisons for all nine algorithms (`Merge Sort`, `Insertion Sort`, `Greedy`, `Dynamic Programming`, `Exhaustive Subset Search`, `Backtracking`, `Unpruned Backtracking`, `Priority-Queue Dijkstra`, and `Linear-Scan Dijkstra`) are documented in [`docs/algorithms-and-benchmarks.md`](./algorithms-and-benchmarks.md).

## 10. Complexity Analysis
- **Sorting:** Merge Sort achieves $\Theta(n \log n)$ time / $O(n)$ space vs. Insertion Sort's $O(n)$ best and $\Theta(n^2)$ average/worst time.
- **Greedy:** $O((V + E)\log V + R)$ time, $O(V + E)$ space.
- **Subset Optimization:** DP runs in pseudo-polynomial $O((V + E)\log V + R \cdot T \cdot B)$ time/space vs. Exhaustive Search's exponential $O((V + E)\log V + 2^R)$ time.
- **Sequence Search:** Both Pruned and Unpruned Backtracking have $O(R \cdot (V + E)\log V + R!)$ worst-case time and $O(R \cdot V + R^2)$ space; pruning cuts practical search trees without changing the worst-case bound.
- **Shortest Path:** Priority-Queue Dijkstra runs in $O((V + E)\log V)$ time vs. Linear-Scan Dijkstra's $O(V^2 + E)$ time (both $O(V + E)$ space).

## 11. Implementation and Integration
- **C++ Engine:** `engine/include/*.hpp` and `engine/src/*.cpp`, bridged via `JsonAdapter.cpp` and `main.cpp` using `nlohmann/json` v3.11.3.
- **Backend:** `backend/src/` exposes 8 REST endpoints (`/api/health`, `/api/game/*`), using `requestRoute()` for `acceptDelivery` and `advanceGame` and `invokeCppEngine()` for `analyzeGame`.
- **Frontend:** `frontend/src/` implements 5 routes (`/`, `/setup`, `/play`, `/insights`, `/results`), `sessionStorage` session/baseline restoration, interactive SVG city map, and offline demo fallback.

## 12. Testing Methodology and Actual Test Results
- **C++ Unit & Equivalence Tests (`engine/tests/test_main.cpp`):** **143 / 143 passed** under `-std=c++17 -Wall -Wextra -Wpedantic -Werror` (GCC 16.2.0):
  - `10` Graph/Dijkstra + `11` MergeSort + `12` Greedy + `16` DP + `20` Backtracking + `10` JsonAdapter + `10` JsonRoute + `10` InsertionSort + `16` ExhaustiveSubset + `14` UnprunedBacktracking + `14` LinearDijkstra.
- **Backend API & C++ Route Integration Tests (`backend/tests/api.test.js`):** **12 / 12 passed** (`npm test`, running against in-memory fallback when local MySQL is stopped), covering health, game creation, C++ `analyze`, delivery acceptance, unreachable/time/battery/deadline rejections, turn advancement, road closure & restore recovery, shift results, and `503 ENGINE_NOT_READY`.
- **Pending Verification:** Automated browser end-to-end tests across all 10 gameplay steps and live UI screenshots in `docs/screenshots/` are pending (Step 6C.3).

## 13. Benchmark Methodology and Measured Comparisons
All four `-O2` benchmarks (`seed=42`, `std::chrono::steady_clock`, warm-up + median trials, correctness verified before timing, `checksumSink`) passed every equivalence check (`PASS`):
- **Merge Sort vs. Insertion Sort (`N=5000`):** Merge Sort `982.140 us` vs. Insertion Sort `17,823.080 us` on `random` (`18.1x` speedup); Insertion Sort faster on `sorted` (`44.520 us` vs. `401.540 us`).
- **DP vs. Exhaustive (`N=22`, `T=60, B=45`):** DP `177.82 us` (`61,732` states) vs. Exhaustive `38,121.40 us` (`4,194,304` subsets, `~214x` speedup).
- **Pruned vs. Unpruned Backtracking (`N=9`):** In `pruning_effective`, `26.35 us` (`734` calls, `3,310` pruned) vs. `15,987.30 us` (`986,410` calls, `~607x` speedup); in `pruning_less_effective`, `PrunedBranches = 0` and both explore `986,410` calls.
- **PQ vs. Linear-Scan Dijkstra (`V=600`):** Sparse (`E=1,200`): `29.35 us` vs. `403.40 us` (`13.7x` faster for PQ). Dense (`E=134,775`): `764.70 us` vs. `804.77 us` (comparable).

Full tables are in [`docs/algorithms-and-benchmarks.md`](./algorithms-and-benchmarks.md).

## 14. Real-World Application Mapping
- **Last-Mile Logistics & Courier Dispatch:** Models real-time order prioritization (Merge Sort/Greedy), vehicle shift/battery capacity planning (DP), deadline-constrained multi-stop routing (Backtracking), and dynamic traffic rerouting (Dijkstra over open edges).

## 15. Relevant SDG Mapping
- **SDG 9 (Industry, Innovation, and Infrastructure):** Demonstrates resilient routing algorithms that adapt to road infrastructure disruptions.
- **SDG 11 (Sustainable Cities and Communities):** Optimizes urban delivery schedules under strict time and energy budgets, reducing wasted trips.
- **SDG 13 (Climate Action):** Explicitly models battery/energy consumption (`Policy A` route energy + service energy) to encourage energy-aware dispatch.

## 16. Limitations
1. DP uses fixed single-source travel times and ignores order-dependent deadlines; Backtracking is capped at `R <= 10` due to $O(R!)$ growth.
2. Dijkstra Policy A optimizes travel time only, not minimum energy.
3. Production `Dijkstra.cpp` accumulates `energyTo` in `int` without an energy overflow guard.
4. Application is **not yet deployed** to cloud hosting; full browser E2E verification and screenshots (`docs/screenshots/`) are pending.

## 17. Future Scope
- Multi-objective (time + energy Pareto) shortest-path routing.
- Zone-based Divide-and-Conquer partitioning for larger city graphs.
- Automated Playwright end-to-end tests and Linux containerized deployment.

## 18. Conclusion
Clockwork Courier successfully integrates four DAA paradigms and Dijkstra's algorithm into a working full-stack strategy game, backed by 143 C++ unit tests, 12 backend integration tests, and 4 empirical baseline benchmarks.

---

## 19. Proposed 20-Slide PPT Outline
1. Title & Team — *Clockwork Courier: The City Never Waits*
2. Problem Motivation — Last-mile urban delivery under constraints
3. Formal Problem Definition — Graph, courier state, requests, objective
4. Game Design & Rules — Turn-based loop, deadlines, battery, road events
5. System Architecture — React + Express + MySQL/Memory + C++17 CLI
6. City Graph & Data Structures — Adjacency list, min-heap, flattened DP table, bitmasks
7. Divide & Conquer: Merge Sort — Stability, $\Theta(n \log n)$, dispatch board ordering
8. Benchmark 1: Merge Sort vs. Insertion Sort — Random, sorted, reverse-sorted results
9. Greedy Recommendation — Urgency-reward score, $O((V+E)\log V + R)$, trap cases
10. Dynamic Programming — 2-resource 0/1 Knapsack, fixed-cost model & limitations
11. Benchmark 2: DP vs. Exhaustive Subset Search — Pseudo-polynomial vs. $O(2^N)$
12. Backtracking Sequence Search — Route-dependent leg cache, inclusive deadlines, B&B
13. Benchmark 3: Pruned vs. Unpruned Backtracking — Effective vs. non-pruning regimes
14. Supporting Shortest Path: Dijkstra (Policy A) — Min-PQ, blocked-road detours
15. Benchmark 4: PQ Dijkstra vs. Linear-Scan Dijkstra — Sparse vs. dense crossover
16. Backend & C++ JSON Integration — `"analyze"` and `"route"` CLI commands
17. Frontend Gameplay & Insights UI — Interactive SVG map, session sync, results
18. Testing & Verification — 143 C++ tests + 12 Express API tests
19. Real-World Mapping, SDGs & Limitations — SDG 9, 11, 13; modeling boundaries
20. Live Demo & Conclusion

---

## 20. Two-to-Three-Minute Live Demonstration Script
1. **[0:00–0:25] Setup (`/setup`):** Launch backend + frontend, verify live health badge, select `city-01` and `normal` difficulty, and click **Start Shift**.
2. **[0:25–0:55] City Map & Dispatch Board (`/play`):** Show the 8-node city graph, courier budgets (`60 min`, `90 battery`), and pending requests sorted by Merge Sort.
3. **[0:55–1:30] Live Algorithm Insights (`/insights`):** Show Greedy's recommended request, DP's optimal fixed-cost subset, and Backtracking's route-feasible sequence, explaining why DP and Backtracking differ.
4. **[1:30–2:10] Accept & Advance (`/play`):** Accept the recommended delivery, highlight the Dijkstra route on `CityMap`, and click **Next Turn** to show updated position, elapsed time, battery, and score.
5. **[2:10–2:40] Road Disruption (`/play`):** Click a road on `CityMap` to close it, re-run **Analyze**, and show Dijkstra rerouting around the closure.
6. **[2:40–3:00] Shift Results (`/results`):** Click **End Shift** and present the final score and delivery breakdown on `/results`.
