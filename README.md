# Clockwork Courier — Smart City Electric Courier Dispatch & Route Optimization System

**Clockwork Courier** is an interactive smart-city electric vehicle (EV) delivery dispatch simulator that combines a **React 19 + Vite 6** visualization interface with a **Node.js + Express** orchestration API and a **C++17** Design and Analysis of Algorithms (DAA) computation engine.

For the complete, in-depth technical reference—covering design decisions, data structures, step-by-step algorithm analysis, complexity proofs, and architectural trade-offs—see **[PROJECT_GUIDE.md](./PROJECT_GUIDE.md)**.

---

## 1. Problem Statement

Urban last-mile delivery couriers operate under competing real-time constraints:

- **Time Windows & Deadlines:** Each delivery request has a strict deadline and a reward value, while the courier operates inside a fixed **75-minute Fleet Window**.
- **Limited Battery Range:** Electric couriers start at **100% battery**, drain battery per road segment (with higher drain under traffic congestion), and must recharge (`+50%`, capped at `100%`) at dedicated charging hubs when needed.
- **Dynamic Road Incidents:** Unexpected road blockages (`∞` cost) and `2×` traffic congestion force live rerouting across the city network.

---

## 2. Motivation & Objectives

### Motivation
Manual or naive greedy dispatch (e.g., always picking the highest-reward or nearest order) frequently fails under tight deadlines, battery limits, and mid-route blockages. Demonstrating how classical DAA techniques solve these constraints together bridges theoretical algorithm analysis and practical urban logistics (aligned with **UN Sustainable Development Goal 11: Sustainable Cities & Communities**).

### Objectives
- Model a realistic **30-intersection, 56-road** city grid with **4 charging stations** and **10 initial orders** using a single shared graph source (`shared/cityGraph.json`).
- Offload all authoritative DAA computations to a compiled **C++17 engine** (`backend/daa_engine.cpp` / `backend/daa_engine.hpp`) exposed via a **Node.js + Express API** (`backend/server.js`).
- Provide an interactive **React** simulator with dedicated **Simulation Controls** (`Start Simulation`, `Pause`, `Resume`, `Reset`, lifecycle status badge), manual dispatch, live road incidents, custom order management, and visual algorithm walkthroughs.

---

## 3. Key Features

- **Interactive 30-Node City Map (`frontend/src/components/CityMap.jsx`):** Zoomable/pannable SVG grid (`100%`–`260%`) with arterial avenues, canal bridges, diagonal express shortcuts, parks, and buildings.
- **Live Road Incidents:** Toggle **Block Road** (`∞` cost) or **Traffic (2×)** (`2×` travel time, `round(1.5×)` battery) on any road segment and observe live rerouting.
- **Authoritative C++17 Optimization:** Server-side execution of Merge Sort, Floyd-Warshall, 0/1 Knapsack, Backtracking, and Min-Heap benchmarking.
- **Smart Charging & En-Route Deliveries:** Automatically completes pending orders passed along a route within their deadlines and diverts to the nearest feasible charger only when battery is the bottleneck.
- **Lifecycle-Managed Multi-Stop Simulation:** Dedicated Start / Pause / Resume / Reset controls execute validated multi-stop tours without redundant API calls on every stop, finish active legs cleanly on Pause, and perform local pre-dispatch safety checks.
- **Educational Visualizers:** Dedicated tabs for **System Overview**, **How Algorithms Work** (4-step interactive visualizers), **Data Structures Used**, and **Team Info**.

---

## 4. Technology Stack

| Layer | Technology | Role |
| :--- | :--- | :--- |
| **Frontend UI** | React `^19.1.0`, Vite `^6.3.5`, `lucide-react` `^0.511.0`, CSS | Interactive SVG map, simulation state, API communication, visualizers |
| **Backend API** | Node.js (ESM), Express `^4.21.2`, `cors` `^2.8.5` | Request validation, `2 MiB` limit, `child_process.spawn`, timeout/error handling |
| **DAA Engine** | C++17 (`g++`), `nlohmann/json` `v3.11.3` (MIT) | Authoritative graph, DP, backtracking, sorting, and heap computations |
| **Shared Data** | `shared/cityGraph.json` | Single source of truth for the 30-node, 56-road network & initial orders |
| **Testing** | Node built-in test runner (`node:test`), C++ `assert` suite | Frontend unit/contract tests (`22`), Backend API tests (`11`), C++ tests (`21`) |

---

## 5. Algorithms Implemented

All optimization algorithms execute in `backend/daa_engine.hpp`:

1. **Merge Sort (`mergeSortDeliveries`):** Sorts pending deliveries by ascending `deadline` (tie-breaker: descending `reward`) in $O(n \log n)$ time.
2. **Floyd-Warshall (`computeFloydWarshall`):** Precomputes $30 \times 30$ all-pairs shortest travel time, battery cost, `nextNode`, and `nextRoad` matrices in $O(V^3)$ time for $O(1)$ lookups.
3. **0/1 Knapsack DP (`dpKnapsackOrders`):** Selects the maximum-reward subset of individually time- and battery-feasible orders within remaining Fleet Window $T$ in $O(n \cdot T)$ time.
4. **Backtracking with Branch-and-Bound (`backtrackTour`):** Searches for the maximum-reward chained multi-stop tour respecting cumulative travel time, deadlines, and battery, using upper-bound pruning and a `50,000`-state cap.
5. **Min-Heap (`MinHeap`) & Efficiency Benchmark:** Extracts the earliest-deadline order in $O(1)$ peek / $O(\log n)$ push/pop and compares DP $O(n \cdot T)$ against $O(2^n)$ brute force (on identical subsets capped at `15` orders) when `includeComparison: true`.

---

## 6. High-Level System Architecture

```mermaid
flowchart LR
    UI["React + Vite Frontend\n(Port 5173)"]
    Client["optimizeClient.js\n(fetchOptimization + buildFloydAdapter)"]
    Proxy["Vite /api Proxy\n(or VITE_API_BASE_URL)"]
    API["Express API\n(backend/app.js, Port 3001)"]
    Runner["engineRunner.js\n(child_process.spawn + 5s timeout)"]
    CPP["C++17 DAA Engine\n(backend/daa_engine.exe / daa_engine)"]
    Data["shared/cityGraph.json\n(30 Nodes, 56 Roads, 10 Orders)"]

    Data --> UI
    UI --> Client
    Client --> Proxy
    Proxy -->|"POST /api/optimize (JSON)"| API
    API --> Runner
    Runner -->|"stdin JSON"| CPP
    CPP -->|"stdout JSON"| Runner
    Runner --> API
    API --> Client
    Client -->|"FloydAdapter + Advisor"| UI
```

### How the System Works
1. On initial load, reset, road incident, queue mutation, recharge, off-plan dispatch, or comparison toggle, `App.jsx` calls `fetchOptimization()` with `NODES`, `ROADS`, `blockedRoads`, `trafficRoads`, `courierNodeId`, `timeLeft`, `battery`, pending `deliveries`, and `includeComparison`.
2. Express validates the `2 MiB` limit and top-level fields, then spawns the compiled C++ binary, passing JSON via `stdin`.
3. The C++ engine validates all graph/order bounds, runs Merge Sort, Floyd-Warshall, 0/1 Knapsack, Backtracking, nearest-charger selection, and optional benchmarking, and writes a single JSON response to `stdout`.
4. `buildFloydAdapter()` converts JSON `null` unreachable entries to `Infinity` and reconstructs multi-hop paths locally via `nextNode` and `nextRoad`.
5. `evaluateSimulationFeasibility()` validates algorithm-selected candidates (`backtracking.sequence` and `knapsackOrders`) against current reachability, deadlines, `timeLeft`, and `battery` before selection, preferring a currently battery-feasible order while preserving charging (`shouldCharge`) when a time-feasible order requires recharging.
6. **Simulation Controls, Lifecycle States & Dispatch Behavior:**
   - **Shared Control Bar:** A single responsive **Simulation Controls** bar displays the lifecycle status badge along with **Start Simulation**, **Pause**, **Resume**, and **Reset** (replacing duplicate HUD controls).
   - **Seven Lifecycle States (`deriveSimulationState` in `optimizeClient.js`):** Evaluated with deterministic precedence (`Error` > `Pausing` > `Completed` > `No Feasible Deliveries` > `Running` > `Paused` > `Ready`) using explicit `hasStarted` and `isPausing` flags:
     - `Ready`: Initial or reset state (`Start Simulation` enabled once optimization is ready).
     - `Running`: Automatic multi-stop dispatch active (`Pause` enabled).
     - `Pausing`: Transient state (`Pausing…`) while an active courier leg finishes after **Pause** is clicked or the user switches tabs; no subsequent automatic leg starts.
     - `Paused`: Simulation paused between legs with **Resume** and manual **Dispatch Courier** available (when feasible).
     - `Completed`: All pending deliveries finished (`Resume` disabled; **Reset** restores `Ready`).
     - `No Feasible Deliveries`: Pending orders exist but none can be completed within time/deadline/battery constraints (`Resume` disabled; **Reset** restores `Ready`).
     - `Error`: Optimizer API failure (`Resume` and dispatch disabled; **Retry Optimization** or **Reset** available).
   - **Preview vs. Manual vs. Automatic Dispatch:**
     - **Follow Best Combined Route** / **Recharge First** update `targetNodeId` to preview the recommended route on the map and Dispatch card; they do **not** dispatch the courier.
     - **Dispatch Courier** performs a manual single-leg dispatch. When used while `Paused`, status remains `Paused` (never `Pausing`), while `Resume` and `Dispatch Courier` stay disabled until the leg lands and fresh optimization data arrives.
     - **Automatic Dispatch (`Start Simulation` / `Resume`):** Selects validated deliveries (or a reachable charger when `shouldCharge` unlocks a time-feasible order), lets an active leg finish on **Pause**, re-evaluates fresh optimization before **Resume**, and pauses safely without auto-resuming if the user leaves the **Dispatch System** tab.
     - **Reset:** Cancels `requestAnimationFrame`, increments `dispatchEpochRef` to invalidate any stale animation callbacks, clears `hasStarted`/`isPausing`, restores initial depot state, and requests fresh optimization.

---

## 7. Repository Structure

```text
DAA-PROJECT/
├── backend/
│   ├── include/nlohmann/json.hpp   # Vendored nlohmann/json v3.11.3 (MIT)
│   ├── scripts/build-cpp.mjs       # Cross-platform C++17 build script
│   ├── tests/api.test.mjs          # 11 Express API tests
│   ├── .gitignore                  # Ignores node_modules/ and compiled binaries
│   ├── README.md                   # Backend-specific setup & API reference
│   ├── app.js                      # Express app factory (/api/health, /api/optimize)
│   ├── daa_engine.cpp              # C++17 CLI stdin/stdout JSON entry point
│   ├── daa_engine.hpp              # Core C++17 DAA algorithms & validation
│   ├── engineRunner.js             # Subprocess spawn, timeout & output caps
│   ├── package.json                # Backend scripts & dependencies
│   ├── server.js                   # HTTP server entry point (port 3001)
│   └── test_daa_engine.cpp         # 21 C++17 regression tests
├── frontend/
│   ├── public/
│   │   └── favicon.svg                     # Custom 32x32 city-map SVG favicon
│   ├── src/
│   │   ├── api/
│   │   │   ├── optimizeClient.js           # API client, lifecycle/feasibility helpers, FloydAdapter
│   │   │   ├── optimizeClient.test.mjs     # 19 unit tests
│   │   │   └── integration.test.mjs        # 3 Express + C++ contract tests
│   │   ├── components/
│   │   │   ├── AlgoVisualizer.jsx          # 4-step interactive algorithm walkthroughs
│   │   │   ├── AlgorithmsGuideTab.jsx      # Tab 3: Algorithm explanations
│   │   │   ├── CityMap.jsx                 # 30-node interactive SVG map + zoom/pan
│   │   │   ├── DataStructuresTab.jsx       # Tab 4: Data structures visual guide
│   │   │   ├── SystemOverviewTab.jsx       # Tab 1: System overview
│   │   │   └── TeamInfoTab.jsx             # Tab 5: Team Void cards
│   │   ├── data/cityMap.js                 # Re-exports shared/cityGraph.json
│   │   ├── App.jsx                         # Simulation state, API lifecycle & UI
│   │   ├── index.css                       # Application styles & animations
│   │   └── main.jsx                        # React entry point
│   ├── index.html
│   ├── package.json
│   └── vite.config.js                      # Vite config with /api dev proxy
├── shared/
│   └── cityGraph.json                      # Canonical 30-node, 56-road city graph
├── package.json                            # Legacy root convenience scripts
├── PROJECT_GUIDE.md                        # Complete 13-chapter technical report
├── README.md                               # This project overview
├── start.bat                               # Legacy Windows startup script
└── vercel.json                             # Vercel static frontend build config
```

---

## 8. Prerequisites & Setup

### Prerequisites
- **Node.js** `>= 20` (verified with `v24.19.0`) and **npm**
- **C++17 compiler (`g++`)**: MinGW-w64 on Windows or GCC `g++` on Linux

### Installation & Compilation

1. **Install backend dependencies & compile the C++17 engine:**
   ```bash
   npm --prefix backend install
   npm --prefix backend run build:cpp
   ```
   *(On Windows, `build-cpp.mjs` links statically with `-static-libstdc++ -static-libgcc` to produce `backend/daa_engine.exe`; on Linux, it compiles `backend/daa_engine`.)*

2. **Install frontend dependencies:**
   ```bash
   npm --prefix frontend install
   ```

---

## 9. Running the Application & Tests

### Start Backend and Frontend (Two Terminals)
- **Terminal 1 — Express API (port `3001`):**
  ```bash
  npm --prefix backend start
  ```
- **Terminal 2 — Vite Dev Server (port `5173`, proxies `/api` to `3001`):**
  ```bash
  npm --prefix frontend run dev
  ```
Open `http://localhost:5173` in your browser.

### Build Frontend for Production
```bash
npm --prefix frontend run build
```

### Run All Tests
- **Frontend unit & full-stack contract tests (22 tests: 19 unit + 3 integration/contract):**
  ```bash
  npm --prefix frontend test
  ```
- **Backend API tests (11 tests):**
  ```bash
  npm --prefix backend test
  ```
- **C++17 regression suite (21 tests):**
  - Windows:
    ```bash
    g++ -O2 -std=c++17 -Wall -Wextra -Wpedantic -static-libstdc++ -static-libgcc backend/test_daa_engine.cpp -o backend/test_daa_engine.exe
    backend/test_daa_engine.exe
    ```
  - Linux:
    ```bash
    g++ -O2 -std=c++17 -Wall -Wextra -Wpedantic backend/test_daa_engine.cpp -o backend/test_daa_engine
    ./backend/test_daa_engine
    ```

### Browser Verification Summary (Phase B, Step 2C)
Live browser verification against the Vite dev server (`http://localhost:5174/`) and Express + C++ backend (`http://localhost:3001`) completed with **0 console errors** and all active `POST /api/optimize` calls returning `200 OK`:
1. **Initial state (`PASS`):** `Ready` badge, `Start Simulation` & `Reset` enabled, `Pause` & `Resume` disabled, no duplicate HUD controls.
2. **Start Simulation (`PASS`):** Switched to `Running`, dispatched orders automatically, and updated map/telemetry.
3. **Pause during movement (`PASS`):** Finished active leg cleanly, stopped subsequent dispatches, settled at `Paused` (transient `Pausing…` settled in `<1s` before post-click snapshot).
4. **Resume (`PASS`):** Continued automatic dispatch from current courier state until completion.
5. **Manual dispatch while paused (`PASS`):** Completed manual leg, re-optimized (`200 OK`), remained `Paused` with `Resume` enabled (mid-flight `<1s` animation settled before snapshot).
6. **Reset during movement (`PASS`):** Cancelled mid-flight animation, prevented stale callbacks, and restored `Ready` at Central Depot.
7. **Tab switching (`PASS`):** Switching away mid-leg finished the leg safely, paused scheduling, and did not auto-resume upon returning.
8. **Terminal states (`PASS`):** Verified `Completed` (0 pending) and `No Feasible Deliveries` (impossible deadline), `Resume` disabled in both, and `Reset` restoring `Ready`.
9. **Responsive layout (`PASS`):** Verified desktop (`1440×900`) and mobile (`390×844` 2×2 button grid) with no overlap, clipping, or duplicate controls.

---

## 10. API Endpoints

| Method | Path | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Checks API status and C++ binary availability (`isFile` + executable) | `200` (ok), `503` (unavailable) |
| `POST` | `/api/optimize` | Runs Merge Sort, Floyd-Warshall, 0/1 Knapsack, Backtracking, nearest charger, and optional benchmark via C++ | `200` (ok), `400` (validation/JSON), `413` (`> 2 MiB`), `502` (engine crash/bad JSON), `503` (missing binary), `504` (timeout) |

See [backend/README.md](./backend/README.md) for example JSON request/response payloads.

---

## 11. Configuration & Environment Variables

| Variable | Component | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `PORT` | Backend (`server.js`) | `3001` | Port for the Express HTTP server |
| `CORS_ORIGIN` | Backend (`app.js`) | `*` | Allowed CORS origin |
| `DAA_ENGINE_PATH` | Backend (`engineRunner.js`) | `backend/daa_engine(.exe)` | Override path to compiled C++ binary |
| `VITE_API_PROXY_TARGET` | Frontend (`vite.config.js`) | `http://localhost:3001` | Dev-server proxy target for `/api` (supports `.env` via `loadEnv`) |
| `VITE_API_BASE_URL` | Frontend (`optimizeClient.js`) | `""` (relative `/api`) | Production backend base URL (e.g., when frontend is hosted on Vercel) |

---

## 12. Example Workflow

1. Open **2. Dispatch System**. The frontend sends `POST /api/optimize` for the 30-node network (`timeLeft: 75m`, `battery: 100%`, 10 pending orders `A`–`J`).
2. C++ returns `0/1 Knapsack` (`250` points: `E, C, G, D, B, J`) and `Backtracking` (`285` points: `A → E → H → B → F → I → J`).
3. Click **Follow Best Combined Route (A)** → previews `DEPOT → CHG1 → N1` (`6 mins`, `12%` battery), or click **Start Simulation** to execute the 7-stop cached sequence automatically.
4. Toggle **Block Road** on road `5-6` → frontend triggers `POST /api/optimize`, and C++ reroutes `DEPOT → N0 → N1` (`8 mins`, `16%` battery).

---

## 13. Current Limitations & Future Enhancements

### Current Limitations
- **In-memory simulation state:** Refreshing the browser resets deliveries, road incidents, and score (no database persistence).
- **Per-request process spawn:** Each `/api/optimize` call spawns a new C++ process rather than using a persistent worker process.
- **Knapsack vs. multi-stop cost:** `dpKnapsackOrders` uses direct `courierNodeId → nodeId` travel times as an $O(n \cdot T)$ approximation; `backtrackTour` performs exact chained evaluation (capped at `50,000` DFS states).
- **Static educational copy:** Some labels in `DataStructuresTab.jsx` and `AlgorithmsGuideTab.jsx` still reference the earlier client-side JS filenames or 20-node counts.

### Future Enhancements
- Persistent database storage for dispatch history and custom city maps.
- Multi-courier fleet scheduling and dynamic real-time traffic feeds.
- Hosting the Express + C++ Docker container alongside the Vercel frontend using `VITE_API_BASE_URL`.

---

## 14. Contributors (Team Void)

| Name | Roll No | USN |
| :--- | :--- | :--- |
| **Kolli Sai Siddu** | `658` | `01FE25BCS418` |
| **Prathamesh Patil** | `620` | `01FE25BCS343` |
| **Siya Shekhawat** | `653` | `01FE25BCS413` |

---

*For complete architectural analysis, data structures, algorithm proofs, and complexity tables, read **[PROJECT_GUIDE.md](./PROJECT_GUIDE.md)**.*
