# Clockwork Courier — Backend API & C++17 DAA Engine

## Architecture

```text
React + Vite Frontend  ──(HTTP JSON)──▶  Node.js + Express API  ──(stdin/stdout JSON)──▶  C++17 DAA Engine
```

- **Express API (`server.js`, `app.js`, `engineRunner.js`):** Validates HTTP requests, enforces the `2 MiB` payload limit, spawns the compiled C++ binary with `child_process.spawn` (no shell interpolation), enforces a `5s` timeout, and returns structured JSON responses.
- **C++17 Engine (`daa_engine.cpp`, `daa_engine.hpp`):** Authoritative DAA computation engine (Merge Sort, Floyd-Warshall, 0/1 Knapsack, Backtracking with branch-and-bound pruning, Min-Heap benchmark).

---

## Prerequisites

- **Node.js** `>= 20` (tested on `v24.19.0`)
- **C++17 compiler** (`g++` via MinGW-w64 on Windows, or `g++` on Linux)

---

## Setup & Compilation

Install Node dependencies:

```bash
cd backend
npm install
```

### Build C++ Engine

Using the cross-platform script (recommended):

```bash
npm run build:cpp
```

Or manually:

- **Windows (MinGW, statically linked runtime):**
  ```bash
  g++ -O2 -std=c++17 -Wall -Wextra -Wpedantic -static-libstdc++ -static-libgcc daa_engine.cpp -o daa_engine.exe
  ```
- **Linux:**
  ```bash
  g++ -O2 -std=c++17 -Wall -Wextra -Wpedantic daa_engine.cpp -o daa_engine
  ```

---

## Running the Server & Tests

Start the Express API (default port `3001`, configurable via `PORT` and `CORS_ORIGIN`):

```bash
npm start
```

Run the API test suite:

```bash
npm test
```

---

## Endpoints

### `GET /api/health`
Returns API and C++ engine availability (`200` when ready, `503` when binary is missing):

```json
{
  "status": "ok",
  "engineAvailable": true,
  "engine": "clockwork-courier-cpp17",
  "platform": "win32"
}
```

### `POST /api/optimize`
Runs the full DAA optimization pipeline via the C++ engine.

**Example Request:**

```json
{
  "nodes": [{ "id": 5, "type": "depot" }, { "id": 6, "type": "charger" }, { "id": 1, "type": "intersection" }],
  "roads": [
    { "id": "5-6", "from": 5, "to": 6, "time": 3, "battery": 6 },
    { "id": "1-6", "from": 1, "to": 6, "time": 3, "battery": 6 }
  ],
  "blockedRoads": [],
  "trafficRoads": [],
  "courierNodeId": 5,
  "timeLeft": 75,
  "battery": 100,
  "deliveries": [{ "id": "A", "nodeId": 1, "reward": 15, "deadline": 10 }],
  "includeComparison": false
}
```

**Example Response (`200 OK`):**

```json
{
  "success": true,
  "sortedPendingIds": ["A"],
  "floydWarshall": {
    "dist": [[0, 3, 6], [3, 0, 3], [6, 3, 0]],
    "bat": [[0, 6, 12], [6, 0, 6], [12, 6, 0]],
    "nextNode": [[5, 6, 6], [5, 6, 1], [6, 6, 1]],
    "nextRoad": [[null, "5-6", "5-6"], ["5-6", null, "1-6"], ["1-6", "1-6", null]]
  },
  "knapsack": { "maxReward": 15, "totalTime": 6, "chosenIds": ["A"] },
  "backtracking": {
    "bestReward": 15,
    "sequenceIds": ["A"],
    "totalTime": 6,
    "totalBattery": 12,
    "statesExplored": 2,
    "truncated": false
  },
  "nearestCharger": { "nodeId": 6, "totalTime": 3, "totalBattery": 6 },
  "computeTimeMs": 0.12
}
```

---

## Future React Integration

In Phase 3 Step 4, the React frontend will send `POST /api/optimize` (with `VITE_API_BASE_URL` or Vite dev proxy `/api`) whenever road incidents, courier state, or pending deliveries change, replacing client-side DAA computation with the authoritative C++ JSON response.
