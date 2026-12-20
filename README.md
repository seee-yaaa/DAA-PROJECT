# Clockwork Courier: The City Never Waits

An algorithm-driven 2D delivery strategy game built for Design and Analysis of Algorithms (DAA).  
The player operates a courier across the weighted road network of Chronopolis, managing limited shift time, battery capacity, delivery deadlines, and road disruptions.

---

## Project Status

| Component | Status | Notes |
|---|---|---|
| C++ Core Models, City Graph & Dijkstra (Policy A) | Implemented & Unit-Tested | 10 Graph/Dijkstra + 14 Linear-Scan equivalence tests in `engine/tests/test_main.cpp` |
| C++ Merge Sort (Divide & Conquer) | Implemented & Benchmarked | 11 MergeSort + 10 InsertionSort tests; benchmarked in `benchmark_sorting.cpp` |
| C++ Greedy Next-Delivery Recommendation | Implemented & Unit-Tested | 12 passing unit tests in `engine/tests/test_main.cpp` |
| C++ Dynamic Programming (2-Resource 0/1 Knapsack) | Implemented & Benchmarked | 16 DP + 16 ExhaustiveSubset tests; benchmarked in `benchmark_dp.cpp` |
| C++ Backtracking Sequence Search | Implemented & Benchmarked | 20 Backtracking + 14 UnprunedBacktracking tests; benchmarked in `benchmark_backtracking.cpp` |
| C++ JSON CLI Adapter (`clockwork_engine.exe`) | Implemented & Integrated | `"analyze"` & `"route"` commands (`nlohmann/json` v3.11.3); 20 tests |
| Node.js + Express + TypeScript + MySQL Backend | Implemented & Tested | 8 REST endpoints with MySQL + memory fallback; 12 API tests (`npm test`) |
| React + Vite + Redux Toolkit + React Router Frontend | Implemented | All 5 screens (`/` , `/setup`, `/play`, `/insights`, `/results`) with live API & demo fallback |

> **Total Verified Automated Tests:** **143 C++ unit tests** + **12 Backend API integration tests**.

---

## Documentation Index

- [Algorithms, Complexity & Benchmarks](docs/algorithms-and-benchmarks.md) — Pseudocode, complexity tables, and all 4 empirical `-O2` benchmark comparisons
- [System Architecture, API & Frontend](docs/architecture-and-api.md) — Mermaid diagrams, Express endpoints, persistence, React UI & deployment status
- [DAA Project Report, PPT Outline & Demo Script](docs/project-report.md) — Academic report, SDG mapping, 20-slide outline & 2–3 min live demo script
- [C++ JSON CLI Protocol](docs/json-protocol.md) — `stdin`/`stdout` schema for `"analyze"` and `"route"`
- [Graph & Dijkstra (Policy A) Notes](docs/graph-and-dijkstra.md) — Adjacency list & shortest-path specification

---

## Technology Stack

- **Algorithm Engine:** C++17 (GCC 16.2.0 MinGW-w64, direct `g++` compilation)
- **Backend:** Node.js, Express.js, TypeScript, MySQL (`mysql2/promise`)
- **Frontend:** React 18, Vite, React Router DOM, Redux Toolkit, React Redux, CSS3

---

## Folder Structure

```text
DAA_Pro/
├── engine/
│   ├── include/          # C++ headers (algorithms, baselines, Graph, Dijkstra, JsonAdapter)
│   ├── src/              # C++ implementations, main.cpp CLI, and 4 benchmark_*.cpp programs
│   ├── tests/            # C++ unit & equivalence tests (test_main.cpp — 143 tests)
│   └── third_party/      # Vendored nlohmann/json v3.11.3
├── backend/
│   ├── sql/              # MySQL schema (schema.sql)
│   ├── src/              # TypeScript Express API (config, models, services, controllers, routes)
│   ├── tests/            # Express API & C++ route integration tests (api.test.js — 12 tests)
│   ├── .env.example      # Environment variable template
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/              # React app (pages, components, layouts, store, hooks, services, styles)
│   ├── .env.example      # Frontend API base URL template
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── docs/
    ├── algorithms-and-benchmarks.md
    ├── architecture-and-api.md
    ├── graph-and-dijkstra.md
    ├── json-protocol.md
    ├── project-report.md
    └── screenshots/
```

---

## Setup & Execution (Windows PowerShell)

### 1. C++ Engine Unit Tests (143 Tests) & CLI Binary
```powershell
g++ -std=c++17 -Wall -Wextra -Wpedantic -Werror -I engine/include -I engine/third_party engine/src/Graph.cpp engine/src/Dijkstra.cpp engine/src/DijkstraLinearScan.cpp engine/src/MergeSort.cpp engine/src/InsertionSort.cpp engine/src/Greedy.cpp engine/src/DynamicProgramming.cpp engine/src/ExhaustiveSubset.cpp engine/src/Backtracking.cpp engine/src/UnprunedBacktracking.cpp engine/src/JsonAdapter.cpp engine/tests/test_main.cpp -o engine/tests/run_tests.exe
.\engine\tests\run_tests.exe
```

Build the JSON CLI binary (`engine/build/clockwork_engine.exe`) used by the Express backend:
```powershell
g++ -std=c++17 -O2 -Wall -Wextra -Wpedantic -Werror -I engine/include -I engine/third_party engine/src/Graph.cpp engine/src/Dijkstra.cpp engine/src/MergeSort.cpp engine/src/Greedy.cpp engine/src/DynamicProgramming.cpp engine/src/Backtracking.cpp engine/src/JsonAdapter.cpp engine/src/main.cpp -o engine/build/clockwork_engine.exe
```

### 1B. C++ Empirical Benchmarks (`-O2`)
```powershell
g++ -std=c++17 -O2 -Wall -Wextra -Wpedantic -Werror -I engine/include engine/src/MergeSort.cpp engine/src/InsertionSort.cpp engine/src/benchmark_sorting.cpp -o engine/build/benchmark_sorting.exe
g++ -std=c++17 -O2 -Wall -Wextra -Wpedantic -Werror -I engine/include engine/src/Graph.cpp engine/src/Dijkstra.cpp engine/src/DynamicProgramming.cpp engine/src/ExhaustiveSubset.cpp engine/src/benchmark_dp.cpp -o engine/build/benchmark_dp.exe
g++ -std=c++17 -O2 -Wall -Wextra -Wpedantic -Werror -I engine/include engine/src/Graph.cpp engine/src/Dijkstra.cpp engine/src/Backtracking.cpp engine/src/UnprunedBacktracking.cpp engine/src/benchmark_backtracking.cpp -o engine/build/benchmark_backtracking.exe
g++ -std=c++17 -O2 -Wall -Wextra -Wpedantic -Werror -I engine/include engine/src/Graph.cpp engine/src/Dijkstra.cpp engine/src/DijkstraLinearScan.cpp engine/src/benchmark_dijkstra.cpp -o engine/build/benchmark_dijkstra.exe
```

---

## Algorithm Analysis: Merge Sort (`engine/src/MergeSort.cpp`)

- **Ordering Rule (`shouldComeBefore`):** Earliest `deadline` first → higher `reward` first → lower `id` first.
- **Divide:** Split `[left..right]` at `mid = left + (right - left) / 2`.
- **Conquer:** Recursively sort `[left..mid]` and `[mid + 1..right]` until subarray size $\le 1$.
- **Combine:** Merge the two sorted halves using a pre-allocated scratch buffer.
- **Recurrence Relation:** $T(n) = 2T(n/2) + \Theta(n)$ with $T(1) = \Theta(1)$.
- **Time Complexity (Best / Average / Worst):** $\Theta(n \log n)$ in all cases (by Master Theorem, Case 2).
- **Auxiliary Space Complexity:** $O(n)$ for the scratch buffer (plus $O(\log n)$ recursion call stack).
- **Stability:** **Stable** — when two elements have equal keys (`!shouldComeBefore(right, left)`), the left-half element is chosen first, preserving original relative order.
- **Benchmarking Note:** Empirical `-O2` timing comparisons against Insertion Sort (`engine/src/benchmark_sorting.cpp`) are recorded in [docs/algorithms-and-benchmarks.md](docs/algorithms-and-benchmarks.md#31-merge-sort-vs-insertion-sort-benchmark_sortingcpp).

---

## Algorithm Analysis: Greedy Recommendation (`engine/src/Greedy.cpp`)

- **Feasibility Rules:** A request is eligible only if `status == Pending`, `destinationNode` is valid and reachable via open roads, `totalTime = travelTime + serviceTime <= remainingTime`, `totalEnergy <= remainingBattery` (Policy A), and `currentTime + totalTime <= deadline`.
- **Scoring Policy:**
  - $\text{urgency} = 1 + \frac{1}{1 + \max(0,\, \text{deadline} - \text{currentTime})}$
  - $\text{priorityScore} = \frac{\text{reward} \times \text{urgency}}{\max(1,\, \text{totalTime} + \lambda \cdot \text{totalEnergy})}$ (default $\lambda = 0.5$)
- **Deterministic Tie-Breaking:** Scores within $10^{-9}$ break by earlier `deadline` $\rightarrow$ higher `reward` $\rightarrow$ lower `id`.
- **Complexity:** Runs single-source Dijkstra once ($O((V + E) \log V)$), scans $R$ requests ($O(R)$), and reconstructs the winning path ($O(V)$):
  - **Total Time:** $O((V + E) \log V + R)$
  - **Auxiliary Space:** $O(V + E)$
- **Limitation:** Greedy makes a locally attractive single-step choice and does **not** guarantee a globally optimal shift schedule; a locally high-scoring delivery can consume time/battery needed for a better multi-delivery sequence.

---

## Algorithm Analysis: Dynamic Programming (`engine/src/DynamicProgramming.cpp`)

- **Model:** 2-resource 0/1 Knapsack selecting a **candidate subset** of pending requests under integer capacities $T = \text{remainingTime}$ and $B = \text{remainingBattery}$, with fixed per-request costs $\text{time}_i = \text{travelTime}_i + \text{serviceTime}_i$ and $\text{energy}_i = \text{estimatedEnergy}_i$.
- **State:** $DP[i][t][b]$ = maximum reward achievable using a subset of the first $i$ eligible requests within time $t \le T$ and battery $b \le B$.
- **Recurrence:**
  $$DP[i][t][b] = \max\bigl(DP[i-1][t][b],\; \text{reward}_i + DP[i-1][t - \text{time}_i][b - \text{energy}_i]\bigr)$$
  (second branch only when $\text{time}_i \le t$ and $\text{energy}_i \le b$).
- **Complexity (Pseudo-Polynomial):**
  - **Time:** $O(R \cdot T \cdot B + (V + E)\log V)$ (single-source Dijkstra for fixed travel times + DP table evaluation)
  - **Auxiliary Space:** $O(R \cdot T \cdot B)$ using a flattened 3D `long long` table (preventing reward overflow) for direct $O(R)$ subset reconstruction, with overflow-safe dimension checks before allocation (5,000,000-state cap).
- **Modeling Limitation:** Treats each request's time and energy costs as fixed estimates and does not validate order-dependent inter-destination travel or sequence deadlines; Backtracking (Step 5D) validates executable sequences.

---

## Algorithm Analysis: Backtracking Sequence Search (`engine/src/Backtracking.cpp`)

- **Purpose:** Validates whether a bounded set of candidate deliveries (e.g., from `selectCandidateSubset`) can be executed in a route-dependent order. DP uses fixed single-source estimates and ignores inter-destination travel and individual deadlines; Backtracking bridges that gap without replacing DP's fixed-cost knapsack model.
- **API & Result (`Backtracking.hpp`):**
  - `searchFeasibleSequence(graph, courier, candidates, maxCandidates = 10)`
  - `validateDpSubsetSequence(graph, courier, allRequests, dpResult, maxCandidates = 10)`
  - Returns `BacktrackingResult` (`validInput`, `feasible`, `fullSetFeasible`, `bestSequence`, `bestReward`, `totalTimeUsed`, `totalEnergyUsed`, `recursiveCalls`, `prunedBranches`, `note`).
- **Hard Candidate Limit:** Enforces `kHardMaxBacktrackCandidates = 10` even if a caller passes a larger `maxCandidates` value.
- **Search State:** `(fromIdx, currentTime, remainingTime, remainingBattery, currentReward, remainingPossibleReward, visited, currentSeq)`.
- **Feasibility, Battery & Deadline Rules:**
  - Destination must be reachable over open roads (precomputed local Dijkstra leg cache per call; never reused across graph mutations).
  - `stepTime = leg.travelTime + req.serviceTime <= remainingTime` (overflow-safe).
  - **Deadline Policy (Inclusive):** `currentTime + stepTime <= req.deadline` (checked in `long long`; includes `serviceTime`).
  - **Battery Policy:** Combined cost `leg.routeEnergy + req.estimatedEnergy <= remainingBattery` (checked in `long long`).
- **Branch-and-Bound & Tie-Breaking:**
  - Prunes only when `currentReward + remainingPossibleReward < bestReward` (strict `<` preserves equal-reward tie-breakers).
  - Tie-breaking: higher `bestReward` $\rightarrow$ shorter `bestSequence` $\rightarrow$ lexicographically smaller request IDs. Zero-reward requests are not added over an empty sequence.
- **Complexity:**
  - **Precomputation:** At most $R + 1$ Dijkstra runs = $O(R \cdot (V + E)\log V)$.
  - **Search:** $O\!\left(\sum_{k=0}^{R} \frac{R!}{(R - k)!}\right) = O(R!)$ worst-case partial sequences ($R \le 10$) with $O(1)$ cached leg lookups.
  - **Space:** $O(R \cdot V + R^2)$ for local leg cache + $O(R)$ recursion stack.

### 2. Backend (Node.js + Express + TypeScript + MySQL)
```powershell
cd backend
npm install
Copy-Item .env.example .env   # Edit .env with your local MySQL credentials
npm run build
npm test
npm start
```
*(Optional MySQL setup: run `backend/sql/schema.sql` in MySQL. If MySQL is stopped or unavailable locally, the backend logs a warning and falls back to in-memory session storage.)*

### 3. Frontend (React + Vite)
```powershell
cd frontend
npm install
Copy-Item .env.example .env   # Defaults to VITE_API_BASE_URL=http://localhost:4000
npm run lint
npm run build
npm run dev
```
Open `http://localhost:5173` in your browser.
