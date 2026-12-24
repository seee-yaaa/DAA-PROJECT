# Clockwork Courier — Complete Technical Guide & Project Report

> **Smart City Electric Courier Dispatch & Route Optimization System**
> **Team Void:** Kolli Sai Siddu (`658` / `01FE25BCS418`), Prathamesh Patil (`620` / `01FE25BCS343`), Siya Shekhawat (`653` / `01FE25BCS413`)
> **Alignment:** Sustainable Cities & Communities (UN Sustainable Development Goal 11)

---

## Chapter 1: Introduction

### 1.1 What the Project Is
**Clockwork Courier** is an interactive smart-city electric vehicle (EV) courier dispatch simulator built to demonstrate **Design and Analysis of Algorithms (DAA)** concepts in a realistic urban logistics setting. Users manage an electric courier starting at **Central Depot (Node `5`)** across a **30-intersection, 56-road** city grid containing **4 charging stations** (`CHG1`–`CHG4`) and **10 initial delivery requests** (`A`–`J`) within a **75-minute Fleet Window**.

### 1.2 The Real-World Problem & Why It Is Challenging
Urban last-mile delivery is a constrained combinatorial optimization problem. A courier cannot simply pick the highest-paying order or the nearest intersection because:
1. **Tight Deadlines:** Visiting a high-reward distant node first may cause multiple urgent nearby orders to expire.
2. **Battery Range:** EVs consume energy on every road segment; running out of battery strands the courier unless a charging hub is visited in time.
3. **Dynamic Disruptions:** Road closures and traffic congestion alter shortest paths and energy costs mid-shift, invalidating static pre-planned routes.

### 1.3 Role of Design and Analysis of Algorithms (DAA)
Classical DAA paradigms address distinct facets of this problem:
- **Divide & Conquer (`Merge Sort`):** Maintains a deterministic priority ordering of pending orders by earliest deadline.
- **Graph Optimization (`Floyd-Warshall`):** Precomputes all-pairs shortest travel time and battery matrices so route queries and multi-stop tour evaluations run in $O(1)$ per lookup.
- **Dynamic Programming (`0/1 Knapsack`):** Computes an $O(n \cdot T)$ subset reward bound within the remaining Fleet Window $T$.
- **Backtracking with Branch-and-Bound:** Searches over feasible order permutations to find a valid chained multi-stop tour that satisfies cumulative deadlines and battery limits.
- **Priority Queue (`Min-Heap`):** Demonstrates $O(1)$ peek / $O(\log n)$ urgent-order extraction in efficiency comparisons.

### 1.4 Scope & Expected Outcomes
- **Implemented Scope:** Single-courier, single-cycle (`75m`) simulator with interactive SVG map, live road incidents, custom/sample request management, automated multi-stop dispatch, and an authoritative C++17 backend accessed via an Express API.
- **Expected Outcomes:** Accurate route optimization under dynamic road/battery constraints, transparent visual walkthroughs of DAA execution, and clean separation between UI state (React) and algorithm computation (C++17).

---

## Chapter 2: Problem Definition and Requirements

### 2.1 Graph Model
The city network (`shared/cityGraph.json`) is a weighted undirected graph $G = (V, E)$:
- **Vertices ($|V| = 30$):** Intersections `0`–`29` arranged on a $6 \times 5$ grid (`1440 × 930` SVG canvas):
  - **Depot:** Node `5` (`Central Depot`, `DEPOT`) — starting location.
  - **Charging Stations (4):** Node `6` (`CHG1`), Node `13` (`CHG2`), Node `17` (`CHG3`), Node `22` (`CHG4`).
  - **Standard Intersections (25):** Remaining nodes (`N0`–`N29`).
- **Edges ($|E| = 56$):** Bidirectional roads with integer base weights:
  - `time` (`3–5` mins) and `battery` (`6–10%`, `2%` per minute on standard avenues/bridges; `7%` for `4m` shortcuts, `9%` for `5m` bridge shortcuts).
  - Optional metadata: `bridge: true`, `shortcut: true`.

### 2.2 Delivery Requests, Constraints & Simulation Rules
- **Initial Orders (`A`–`J`):** 10 orders (`reward` `15–60`, `deadline` `10–44m`).
- **Fleet Window (`timeLeft`):** Starts at `75m`; each trip deducts `tripTime` (`timeLeft = max(0, timeLeft - tripTime)`).
- **Deadline Decay:** After every trip, each remaining pending order's deadline decreases by `tripTime`.
- **En-Route Delivery:** Any pending order at an intermediate node passed along the active route with `arrivalTime <= deadline` is delivered automatically en route (`+reward`, 2-second green animation).
- **Battery & Charging:** Starts at `100%`. Stopping at any charger (`destNode.type === 'charger'`) restores `+50%`:
  $$\text{battery} = \min(100, \text{battery} + 50)$$
- **Road Incidents:**
  - **Block Road:** Edge excluded from Floyd-Warshall ($\text{cost} = \infty$).
  - **Traffic (`2×`):** $\text{edgeTime} = \text{baseTime} \times 2$ and $\text{edgeBattery} = \text{llround}(\text{baseBattery} \times 1.5)$.
- **On-Time Rate (`satisfaction`):** Starts at `100%`; each missed/impossible order deducts `15%` (`max(0, rate - 15 * missedCount)`).
- **Sample Request Pricing (`Fill Sample`):** Uses Floyd-Warshall shortest time $t$ from `courierNodeId` (fallback `12m` if unreachable):
  $$\text{Value} = 10 + 3 \times t, \qquad \text{Deadline} = \max\left(8,\; \lceil 1.6 \times t \rceil\right)$$

### 2.3 Implemented vs. Future Functionality
- **Implemented:** Single-courier simulation, 30-node static graph, dynamic road incidents, custom/sample orders, C++17 optimization API, automated dispatch, interactive visualizers.
- **Not Implemented (Future Scope):** Multi-courier fleet routing, persistent database storage, user authentication, live external map/traffic APIs.

---

## Chapter 3: Technology Stack and Design Decisions

| Technology | Used In | Why Selected | Alternatives Considered & Why Not Selected |
| :--- | :--- | :--- | :--- |
| **React 19 + JavaScript** | `frontend/src/` | Component-based reactive UI, clean state/hook lifecycle for SVG animation and API orchestration. | Vanilla DOM manipulation (harder to synchronize HUD, map, and modals); TypeScript (omitted to keep setup lightweight and consistent with existing JS codebase). |
| **Vite 6** | `frontend/vite.config.js` | Fast ES-module dev server with built-in `/api` proxy (`loadEnv`) and compact production bundle. | Create React App (deprecated/slower); Webpack (heavier configuration). |
| **Node.js + Express 4** | `backend/server.js`, `backend/app.js` | Lightweight HTTP orchestration layer: handles JSON parsing, `2 MiB` payload limits, CORS, and `child_process.spawn` cleanly across Windows and Linux. | Pure C++ HTTP server (`cpp-httplib` / `Crow`: requires Winsock linking on Windows and manual HTTP/CORS boilerplate); keeping DAA in JS (less suitable for demonstrating systems-level C++ DAA implementation). |
| **C++17 (`g++`)** | `backend/daa_engine.hpp`, `backend/daa_engine.cpp` | Native compiled performance for $O(V^3)$ graph, DP, and backtracking search; strict type safety and `64-bit` (`long long`) arithmetic. | Python backend (slower inner loops for backtracking/brute-force); WebAssembly/Emscripten (does not demonstrate a separate Backend API → C++ Engine architecture). |
| **`nlohmann/json` (`v3.11.3`, MIT)** | `backend/include/nlohmann/json.hpp` | Single-header, widely adopted C++ JSON parser with zero runtime dependencies; vendored for reproducible offline builds. | Custom hand-written JSON parser (error-prone on escapes/unicode/malformed input); RapidJSON (less ergonomic API). |
| **`child_process.spawn`** | `backend/engineRunner.js` | Direct argument-array execution (`[]`, no shell) isolates each request's `stdin`/`stdout`, enforces `5s` timeout (`SIGKILL`), and caps output (`16 MiB`). | `exec` / shell strings (command-injection risk); persistent worker IPC (more complex crash recovery). |
| **`node:test` + C++ `assert`** | `frontend/src/api/*.test.mjs`, `backend/tests/api.test.mjs`, `backend/test_daa_engine.cpp` | Built into Node.js (`>= 20`) and C++ standard library with zero external test-runner dependencies. | Jest / Vitest / GoogleTest (adds extra dependency weight unnecessary for current test scope). |

---

## Chapter 4: System Architecture

### 4.1 End-to-End Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend (React 19 + Vite)"]
        App["App.jsx\n(Simulation State & Refresh Triggers)"]
        OptClient["optimizeClient.js\n(buildOptimizePayload, fetchOptimization,\nbuildFloydAdapter, shouldReoptimizeAfterTrip)"]
        Map["CityMap.jsx\n(30-Node SVG Renderer)"]
        Graph["shared/cityGraph.json\n(via frontend/src/data/cityMap.js)"]
    end

    subgraph Server["Backend API (Node.js + Express)"]
        Express["app.js\n(CORS, 2 MiB limit, /api/health, /api/optimize)"]
        Runner["engineRunner.js\n(spawn, 5s timeout, 16 MiB cap, isFile check)"]
    end

    subgraph Engine["C++17 DAA Engine"]
        CLI["daa_engine.cpp\n(2 MiB bounded stdin, JSON parse)"]
        Core["daa_engine.hpp\n(Validation + DAA Algorithms)"]
    end

    Graph --> App
    App --> OptClient
    OptClient -->|"HTTP POST /api/optimize"| Express
    Express --> Runner
    Runner -->|"stdin JSON"| CLI
    CLI --> Core
    Core -->|"stdout JSON"| CLI
    CLI --> Runner
    Runner --> Express
    Express --> OptClient
    OptClient -->|"FloydAdapter + Advisor"| App
    App --> Map
```

### 4.2 Layer Responsibilities & Request Lifecycle

```mermaid
sequenceDiagram
    participant User
    participant React as App.jsx / optimizeClient.js
    participant Express as Express API (app.js + engineRunner.js)
    participant Cpp as C++17 Engine (daa_engine)

    User->>React: Initial Load / Road Incident / Queue Edit / Reset / Compare
    React->>React: Increment optTrigger, create AbortController + reqId
    React->>Express: POST /api/optimize (pending deliveries + graph + state)
    Express->>Express: Validate <= 2 MiB & required top-level fields
    Express->>Cpp: spawn(daa_engine) + write JSON to stdin
    Cpp->>Cpp: Validate bounds (<=200 nodes, <=2000 roads, <=200 deliveries)
    Cpp->>Cpp: Run Merge Sort, Floyd-Warshall, Knapsack, Backtracking, Charger, Benchmark
    Cpp-->>Express: stdout JSON (exit 0) or error JSON (exit 1)
    Express-->>React: HTTP 200 JSON (or 400/413/502/503/504)
    React->>React: Discard if aborted or reqId != requestSeqRef.current
    React->>React: buildFloydAdapter() converts null -> Infinity
    React-->>User: Render route, optimizer cards & enable dispatch
```

### 4.3 Error Handling & Stale-Response Protection
- **Frontend:** `AbortController` cancels superseded `fetch` calls; `requestSeqRef` discards any late response if a newer request was issued (`reqId !== requestSeqRef.current`). On non-abort errors, `autoSim` is paused, dispatches are disabled, and a **Retry Optimization** button is shown.
- **Backend:** Returns `400` for malformed JSON/missing fields/C++ validation errors, `413` for `> 2 MiB` payloads, `503` if the C++ binary is missing/non-file, `504` on `5s` timeout (`SIGKILL`), and `502` on engine crash or invalid stdout JSON. Never exposes filesystem paths or stack traces.

---

## Chapter 5: Data Structures and Graph Representation

Implemented across `shared/cityGraph.json`, `backend/daa_engine.hpp`, and `frontend/src/api/optimizeClient.js`:

1. **Weighted Undirected Graph (`CityNode[]`, `RoadEdge[]`):**
   - Nodes store `id` and `type` (`"intersection"`, `"depot"`, `"charger"`).
   - Roads store `id`, `fromId`, `toId`, `fromIdx`, `toIdx`, `baseTime`, `baseBattery`.
   - *Alternative:* Adjacency lists save memory on sparse graphs, whereas edge lists + $V \times V$ matrices are ideal for $V = 30$ because Floyd-Warshall requires dense $O(V^2)$ tables.
2. **Node ID Index Map (`unordered_map<int, int>` in C++, `Map<id, idx>` in JS):**
   - Maps arbitrary non-negative node IDs to dense `0..V-1` matrix indices, decoupling matrix indexing from external IDs.
3. **2D All-Pairs Matrices (`dist[][]`, `bat[][]`, `nextNodeIdx[][]`, `nextRoadId[][]`):**
   - `long long` (`64-bit`) matrices in C++ prevent addition overflow; unreachable cells serialize as JSON `null` and are converted back to `Infinity` by `buildFloydAdapter()`.
4. **2D Dynamic Programming Table (`vector<vector<long long>> dp[n + 1][T + 1]`):**
   - Bounded by `MAX_DELIVERIES = 200` and `MAX_TIME_LEFT = 10000` (worst-case `201 × 10,001 × 8B ≈ 16 MB`).
5. **Hash Sets & Maps (`unordered_set<string>` / `Set` / `Map`):**
   - `blockedRoads` and `trafficRoads` provide $O(1)$ incident checks; `nodeIdToIdx` and `byId` maps enable $O(1)$ lookups during path reconstruction and UI rendering.
6. **Min-Heap (`MinHeap<Delivery, Compare>` flat `std::vector`):**
   - Complete binary tree stored in a contiguous array (`parent = (i - 1) / 2`, `left = 2i + 1`, `right = 2i + 2`) for cache-friendly $O(\log n)$ push/pop and $O(1)$ peek.
7. **Recursion Stack & Visited Array (`currSeq[]`, `used[]`):**
   - Tracks the active candidate tour in `backtrackTour` and prevents revisiting an order within a branch.

---

## Chapter 6: Detailed Algorithm Analysis

### 6.1 Merge Sort (`mergeSortDeliveries`, `backend/daa_engine.hpp:113–135`)
- **Purpose:** Orders pending deliveries deterministically by urgency.
- **How It Works:** Recursively splits `deliveries[l..r]` at `m = l + (r - l) / 2` and merges halves comparing `left[i].deadline < right[j].deadline` (tie-breaker: `left[i].reward > right[j].reward`).
- **Selection & Alternative:** Chosen over Quick Sort ($O(n^2)$ worst-case) and Insertion Sort ($O(n^2)$) because Merge Sort guarantees $O(n \log n)$ worst-case time and stability.
- **Complexity:** Time $O(n \log n)$, Space $O(n)$ (auxiliary subarrays).
- **Example:** `[B(40m), A(10m), E(14m)]` → `[A(10m), E(14m), B(40m)]`.

### 6.2 Floyd-Warshall (`computeFloydWarshall`, `backend/daa_engine.hpp:144–197`)
- **Purpose:** Computes all-pairs shortest travel time, corresponding battery cost, and next-hop routing tables across all $V$ intersections.
- **How It Works:**
  1. Initializes `dist[i][i] = 0`, `bat[i][i] = 0`, `nextNodeIdx[i][i] = i`, and all other entries to `INF_COST` (`10¹²`).
  2. Inserts non-blocked roads bidirectionally with `timeCost = baseTime * (traffic ? 2 : 1)` and `batCost = traffic ? llround(baseBattery * 1.5) : baseBattery`.
  3. Runs the triple loop $k, i, j \in [0, V)$: if $\text{dist}[i][k] + \text{dist}[k][j] < \text{dist}[i][j]$, updates `dist[i][j]`, `bat[i][j]`, `nextNodeIdx[i][j]`, and `nextRoadId[i][j]`.
- **Selection & Alternative:** Chosen over single-source Dijkstra or repeated Dijkstra ($O(V \cdot (V + E) \log V)$) because $V = 30$ is small ($30^3 = 27{,}000$ simple integer operations) and Backtracking requires arbitrary pair-to-pair `dist[u][v]` lookups in $O(1)$.
- **Complexity:** Time $O(V^3)$, Space $O(V^2)$; query $O(1)$, path reconstruction $O(\text{hops})$.
- **Example:** Blocking road `5-6` changes `dist[5][1]` from `6m` (`5 → 6 → 1`) to `8m` (`5 → 0 → 1`).

### 6.3 0/1 Knapsack (`dpKnapsackOrders`, `backend/daa_engine.hpp:212–255`)
- **Purpose:** Computes the maximum-reward subset of individually feasible orders fitting within Fleet Window $T$.
- **How It Works:**
  1. For each order $i$, computes direct cost `fw.dist[courierIdx][nodeIdx]` and `fw.bat[courierIdx][nodeIdx]`. Marks order eligible if `cost < INF_COST && cost <= deadline && cost <= T && batCost <= batteryLeft`.
  2. Fills DP table:
     $$dp[i][t] = \max\big(dp[i-1][t],\; dp[i-1][t - w_i] + \text{reward}_i\big) \quad (w_i \le t)$$
  3. Reconstructs `chosenIds` from `dp[n][T]` backwards.
- **Selection & Alternative:** Chosen over Greedy (e.g., max reward/time ratio, which fails 0/1 packing) and $O(2^n)$ brute force.
- **Complexity:** Time $O(n \cdot T)$, Space $O(n \cdot T)$.
- **Limitation:** Uses direct `courierIdx → nodeIdx` weights as a single-resource approximation; it does **not** guarantee a cumulatively executable multi-stop route.
- **Example:** On the initial 10 orders (`T = 75`, `battery = 100`), selects `E, C, G, D, B, J` for `250` points.

### 6.4 Backtracking with Branch-and-Bound (`backtrackTour`, `backend/daa_engine.hpp:267–325`)
- **Purpose:** Finds the highest-reward **executable** chained multi-stop tour satisfying cumulative deadlines, Fleet Window `timeLeft`, and `batteryLeft`.
- **How It Works:**
  1. Pre-filters `pending` to individually feasible `candidates`.
  2. Runs recursive DFS maintaining `elapsed`, `batUsed`, `reward`, `used[]`, and `currSeq[]`.
  3. **Upper-Bound Pruning:** Sums `reward` plus all unused candidates still individually reachable from `currIdx` within `deadline`, `timeLeft`, and `batteryLeft`. If `upperBound <= bestReward`, prunes the branch.
  4. **Feasibility Pruning:** Skips any transition where `elapsed + t > d.deadline`, `elapsed + t > timeLeft`, or `batUsed + b > batteryLeft`.
  5. **State Cap:** Stops exploring once `statesExplored >= 50000` (`truncated = true`).
- **Selection & Alternative:** Chosen over greedy nearest-neighbor/earliest-deadline heuristics (which miss higher-reward multi-stop chains) and exhaustive TSP without pruning ($O(n!)$).
- **Complexity:** Worst-case $O(k!)$ where $k \le n$ feasible candidates, heavily pruned in practice and hard-capped at `MAX_BACKTRACK_STATES = 50000`.
- **Example:** On the initial 10 orders, finds `A → E → H → B → F → I → J` (`285` points, `99` states explored).

### 6.5 Min-Heap & Efficiency Benchmark (`MinHeap` & `includeComparison`, `backend/daa_engine.hpp:52–110, 650–700`)
- **Purpose:** Demonstrates $O(\log n)$ priority-queue extraction (NOT Heap Sort) and compares DP $O(n \cdot T)$ against $O(2^n)$ brute force.
- **How It Works:** Executed only when `includeComparison: true`. Slices `cmpDeliveries` to `min(n, 15)` sorted orders so DP and brute force evaluate the **exact same subset** (reporting `ordersEvaluated`, `totalPendingOrders`, `subsetTruncated`), and pushes all `deliveries` into `MinHeap` to peek `heapTop` (earliest deadline).
- **Complexity:** `MinHeap` `peek()` $O(1)$, `push()`/`pop()` $O(\log n)$; brute-force benchmark $O(2^{\min(n, 15)} \cdot \min(n, 15))$.

---

## Chapter 7: Algorithm Dependencies and Execution Flow

In `executeEngine()` (`backend/daa_engine.hpp:556–704`), the algorithms execute in the following exact dependency structure:

```mermaid
flowchart TD
    In["Validated Request\n(nodes, roads, blocked, traffic, courier, timeLeft, battery, deliveries)"]
    MS["1. Merge Sort\n(sorts deliveries -> sortedPendingIds)"]
    FW["2. Floyd-Warshall\n(builds dist, bat, nextNode, nextRoad)"]
    DP["3a. 0/1 Knapsack\n(uses fw + sorted deliveries)"]
    BT["3b. Backtracking\n(uses fw + sorted deliveries)"]
    NC["3c. Nearest Charger\n(uses fw + nodes + timeLeft + battery)"]
    BM["4. Optional Benchmark (includeComparison)\n(DP vs Brute Force on <=15 sorted deliveries + MinHeap peek)"]
    Out["JSON Response"]

    In --> MS
    In --> FW
    MS --> DP
    MS --> BT
    FW --> DP
    FW --> BT
    FW --> NC
    MS --> BM
    FW --> BM
    DP --> Out
    BT --> Out
    NC --> Out
    BM --> Out
```

**Key Implementation Facts:**
- **Merge Sort** and **Floyd-Warshall** are independent of each other.
- **0/1 Knapsack** and **Backtracking** both consume `fw` and the Merge-Sorted `deliveries`, running **independently in parallel** (Backtracking does **not** take Knapsack's output as input).
- **Nearest Charger** consumes `fw`, `nodes`, `timeLeft`, and `battery`.
- **Benchmark** runs only when `includeComparison: true` and evaluates DP and brute force on the identical `cmpDeliveries` slice (`min(n, 15)`).

---

## Chapter 8: Frontend Implementation

- **Entry & Tabs (`frontend/src/App.jsx`):** Manages 5 tabs (`SystemOverviewTab`, `Dispatch System`, `AlgorithmsGuideTab`, `DataStructuresTab`, `TeamInfoTab`) and rules/summary modals.
- **API Client, Adapter & Feasibility (`frontend/src/api/optimizeClient.js`):**
  - `buildOptimizePayload`: filters `deliveries` to `status === 'pending'` and serializes `Set`s.
  - `fetchOptimization`: sends `POST /api/optimize` with `AbortController` `signal`, rethrows `AbortError`, and parses JSON safely.
  - `buildFloydAdapter`: converts JSON `null`/`NaN`/`Infinity` to `Infinity` and reconstructs `getPath(startId, targetId)` locally via `nextNode`/`nextRoad` with a hop guard.
  - `shouldReoptimizeAfterTrip`: returns `true` only on recharge, manual off-plan dispatch, or cached tour exhaustion with pending orders remaining.
  - `evaluateSimulationFeasibility`: validates `backtracking.sequence` and `knapsackOrders` against current pending deliveries (`reachable`, `totalTime <= deadline`, `totalTime <= timeLeft`, `totalBattery <= battery`), preferring fully feasible orders over time-feasible-only orders, filtering out stale/infeasible candidates, and computing `shouldCharge` only when `hasTimeFeasibleOrder` is true and a charger is reachable.
  - `deriveSimulationState` (`SIMULATION_STATES`): derives the 7 lifecycle states (`Ready`, `Running`, `Pausing`, `Paused`, `Completed`, `No Feasible Deliveries`, `Error`) using explicit `hasStarted` and `isPausing` flags with deterministic precedence (`Error` > `Pausing` > `Completed` > `No Feasible Deliveries` > `Running` > `Paused` > `Ready`), returning `{ status, primaryAction, primaryLabel, canStart, canPause, canResume, canManualDispatch, canReset }`.
- **Simulation, Lifecycle Controls & Termination (`App.jsx`):**
  - **Shared Simulation Controls Bar (`.sim-controls-bar`):** Renders a single responsive control bar with the lifecycle status badge and **Start Simulation**, **Pause** (`Pausing…` while an active leg finishes), **Resume**, and **Reset** (duplicate HUD `Auto-Dispatch`/`Reset` buttons were removed from Mobile and Desktop HUDs).
  - `requestAnimationFrame` animates `courierPos` and `courierAngle` smoothly along `activeRoute.path`, guarded by `dispatchEpochRef`. **Pause** clears `autoSim` and sets `isPausing` without incrementing `dispatchEpochRef`, allowing the active leg to finish cleanly before transitioning to `Paused`. **Reset** increments `dispatchEpochRef`, cancels `animFrameRef`, clears `hasStarted`/`isPausing`, restores initial depot state, and calls `triggerReoptimize()`.
  - **Route Preview vs. Manual vs. Automatic Dispatch:** **Follow Best Combined Route** / **Recharge First** (`setTargetNodeId`) only preview the next recommended leg on the map; **Dispatch Courier** (`dispatchToRoute`, gated by `simLifecycle.canManualDispatch`) executes a manual single-leg trip (remaining `Paused` rather than `Pausing` when triggered while paused, with `Resume` waiting for fresh `optState.status === 'ready'`); **Start Simulation** / **Resume** (`autoSim`) step through feasible routes/charging until `Completed` or `No Feasible Deliveries` without redundant `/api/optimize` calls.
  - **Tab-Switch Safety:** Leaving the `Dispatch System` tab (`activeTab !== 'system'`) pauses `autoSim` (setting `isPausing` if a leg is moving so it finishes safely) and does not auto-resume upon returning.
  - `canReachCharger` is gated by `feasibility.hasTimeFeasibleOrder` so unreachable or deadline-expired queues terminate cleanly (`isStranded` / `isGameOver`) instead of looping on a charger.
  - `optTrigger` + `latestSnapshotRef` + `requestSeqRef` control when backend optimization runs, preventing API calls during animations, tab switches, node selections, or cached automatic dispatch steps.
  - Displays `Optimizing` / `Ready` / `Failed` status pill, disables Start/Resume/Manual Dispatch when `optState.status !== 'ready'`, and provides **Retry Optimization** on backend failure.
- **Static Assets & Map Visualization (`frontend/public/favicon.svg`, `frontend/index.html`, `frontend/src/components/CityMap.jsx`):** Custom `32×32` Mini City Map SVG favicon linked in `index.html`; `CityMap.jsx` renders the memoized `StaticCityBackdrop`, interactive roads (`Block Road`, `Traffic 2×`), nodes, delivery/expiring/delivering pins, and wheel/pointer zoom (`100%`–`260%`) & pan.

---

## Chapter 9: Backend and C++ Integration

- **Express App (`backend/app.js`, `backend/server.js`):**
  - `cors({ origin: process.env.CORS_ORIGIN || '*' })` and `express.json({ limit: 2 MiB })`.
  - `GET /api/health`: checks `isEngineAvailable` (`statSync().isFile()` + `accessSync(F_OK | X_OK)`) and returns `200` or `503`.
  - `POST /api/optimize`: checks object body and required fields (`nodes`, `roads`, `courierNodeId`, `timeLeft`, `battery`, `deliveries`), then invokes `runCppEngine()`.
- **Subprocess Runner (`backend/engineRunner.js`):**
  - Spawns `daa_engine(.exe)` with `[]` arguments (`windowsHide: true`, no shell).
  - Enforces `2 MiB` input cap, `16 MiB` stdout cap, `64 KiB` stderr cap, and `5000 ms` timeout (`SIGKILL`), guarded by a `settled` flag.
- **C++ Input Validation & Bounds (`backend/daa_engine.cpp`, `backend/daa_engine.hpp`):**
  - Bounded chunked `stdin` read (`MAX_STDIN_BYTES = 2 MiB`).
  - `MAX_NODES = 200`, `MAX_ROADS = 2000`, `MAX_DELIVERIES = 200`, `MAX_TIME_LEFT = 10000`, `MAX_EDGE_WEIGHT = 1000000`, `MAX_DELIVERY_VALUE = 1000000000`, `battery ∈ [0, 100]`.
- **Vite Dev Proxy (`frontend/vite.config.js`):** Uses `loadEnv(mode, process.cwd(), '')` to proxy `/api` → `VITE_API_PROXY_TARGET || 'http://localhost:3001'`.

---

## Chapter 10: Testing and Verification

| Suite | Command | Verified Count | What It Verifies | What It Does Not Verify |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend Unit & Contract** | `npm --prefix frontend test` | **22 passed, 0 failed** (`19` unit + `3` integration/contract) | `buildOptimizePayload`, `buildFloydAdapter` (14 edge cases), `fetchOptimization` errors/abort, `vite.config.js` `.env`, `shouldReoptimizeAfterTrip`, `evaluateSimulationFeasibility`, `deriveSimulationState` (all 7 states, precedence, manual-while-paused, settling, reset, error), real Express + C++ contract | React DOM rendering / user clicks |
| **Backend API** | `npm --prefix backend test` | **11 passed, 0 failed** | `/api/health`, `/api/optimize` 30-node baseline, malformed JSON, missing fields, exact `2 MiB` boundary, C++ `400` errors, missing/directory binary (`503`), timeout child kill (`504`), bad stdout (`502`), concurrent `Promise.all` isolation | Cloud deployment networking |
| **C++ Regression** | `test_daa_engine_static.exe` / `/tmp/test_daa_engine` | **21 passed, 0 failed** (Windows & Linux WSL) | 30-node baseline, 56-road paths, empty queue, `timeLeft = 0`, low battery, cumulative battery/deadlines, `>7` orders, `50,000`-state truncation, blocked/traffic/unreachable, invalid IDs/numbers/overflow, `200`/`2000`/`200` bounds, fair `17`-order benchmark, charger feasibility | `stdin > 2 MiB` (tested separately via CLI) |
| **Production Build** | `npm --prefix frontend run build` | Passed (`1638` modules) | Vite bundling of React + `shared/cityGraph.json` | Runtime behavior |
| **Live Browser (Step 2C)** | Vite (`:5174`) + Express (`:3001`) | **9/9 scenarios PASS** (`0` console errors, all active `/api/optimize` `200 OK`) | Initial `Ready` state, Start → `Running`, Pause during movement (active leg finishes → `Paused`), Resume, manual dispatch while paused, Reset during movement, Tab-switch auto-pause, `Completed` & `No Feasible Deliveries` terminal states, Desktop (`1440×900`) & Mobile (`390×844`) responsive bar without duplicate HUD controls | Transient `<1s` mid-flight `Pausing…` / disabled states settled before post-click snapshot |

---

## Chapter 11: Complexity and Performance Analysis

| Component | Time Complexity | Space Complexity | Practical Notes |
| :--- | :--- | :--- | :--- |
| **Merge Sort** | $O(n \log n)$ | $O(n)$ | Negligible for $n \le 200$. |
| **Floyd-Warshall** | $O(V^3)$ | $O(V^2)$ | For $V = 30$: $27{,}000$ iterations; bounded at $V \le 200$ ($8 \times 10^6$ ops). |
| **0/1 Knapsack** | $O(n \cdot T)$ | $O(n \cdot T)$ | For $n = 10, T = 75$: $750$ cells; bounded at $n \le 200, T \le 10{,}000$ ($\le 16\text{ MB}$). |
| **Backtracking** | $O(k!)$ worst-case (pruned) | $O(k)$ recursion depth | $99$ states on initial 10 orders; hard-capped at `50,000` states. |
| **Brute-Force Benchmark** | $O(2^m \cdot m)$, $m = \min(n, 15)$ | $O(m)$ | Runs only when `Compare` is open (`includeComparison: true`). |
| **IPC & Process Spawn** | Per-request `spawn` | `2 MiB` in / `16 MiB` out | Subprocess spawn adds ~`50–120 ms` per `/api/optimize` call on Windows; minimized by caching multi-stop tours during automatic simulation (`Start Simulation` / `Resume`). |

---

## Chapter 12: Limitations and Future Scope

### Genuine Current Limitations
1. **No Persistence:** All state lives in React memory; refreshing resets the simulation.
2. **Per-Request Process Spawn:** Express spawns a new C++ process per `/api/optimize` call instead of reusing a persistent worker.
3. **Knapsack Approximation:** `dpKnapsackOrders` uses direct `courierNodeId → nodeId` weights; `backtrackTour` handles exact chained feasibility (up to `50,000` states).
4. **Legacy Root Scripts & Static UI Text:** Root `package.json` (`"cpp"` script) and `start.bat` reflect the older standalone C++ demo; `DataStructuresTab.jsx` and `AlgorithmsGuideTab.jsx` still reference `pathfinding.js`, `daaAlgorithms.js`, `51 Roads`, or `20×20` in static explanatory text.
5. **SVG Accessibility:** `<svg role="img">` in `CityMap.jsx` does not expose individual road/node `<g>` elements to keyboard navigation or accessibility-tree click tools.

### Future Scope (Not Currently Implemented)
- Multi-courier dispatch, persistent database storage (PostgreSQL/SQLite), user authentication, persistent C++ worker pool, and separate production hosting of the Express + C++ backend (e.g., Docker on Render/Railway) paired with Vercel via `VITE_API_BASE_URL`.

---

## Chapter 13: Conclusion

Clockwork Courier demonstrates how classical DAA techniques (**Merge Sort**, **Floyd-Warshall**, **0/1 Knapsack DP**, **Branch-and-Bound Backtracking**, and **Min-Heap**) work together in a constrained smart-city EV dispatch simulator. Separating the **React + Vite** visualization layer from the **Express + C++17** computation backend preserves responsive UI interactions while keeping all algorithmic logic in a single, strongly typed, resource-bounded C++ engine backed by a canonical `shared/cityGraph.json` data source.
