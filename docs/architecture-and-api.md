# Clockwork Courier — System Architecture, API & Frontend Integration

This document describes the implemented three-tier architecture connecting the React frontend, the TypeScript/Express backend, MySQL/in-memory persistence, and the C++17 algorithm engine.

---

## 1. System Architecture

```mermaid
flowchart LR
    UI["React 18 + Vite Frontend\n(Redux Toolkit, React Router)"]
    API["Express REST API\n(TypeScript, Node.js)"]
    DB["MySQL Pool\n(mysql2/promise)"]
    MEM["In-Memory Fallback\n(Session Map)"]
    CPP["C++17 CLI Engine\n(clockwork_engine.exe)"]

    UI -- "HTTP JSON (fetch)" --> API
    API -- "Primary persistence" --> DB
    API -. "Fallback on DB error" .-> MEM
    API -- "child_process.spawn\n(stdin/stdout JSON)" --> CPP
```

### Layer Responsibilities
- **Frontend (`frontend/`):** Renders the 5-screen strategy UI, manages Redux state (`gameSlice`, `uiSlice`), persists active `gameId` and shift-start `baselineAnalysis` in `sessionStorage`, and falls back to static `demoData.js` when offline.
- **Backend (`backend/`):** Validates HTTP requests, manages game sessions (`createGame`, `getGame`, `analyzeGame`, `acceptDelivery`, `advanceGame`, `applyRoadEvent`, `getGameResults`), persists state, and spawns `clockwork_engine.exe` with a `3000ms` timeout.
- **C++ Engine (`engine/`):** Executes deterministic Graph/Dijkstra routing (`"route"` command) and the full 4-paradigm + Dijkstra analysis (`"analyze"` command) over `stdin`/`stdout` JSON.

---

## 2. Algorithm & Turn Integration Flow

```mermaid
flowchart TD
    S["Start / Restore Shift"] --> A["POST /api/game/:gameId/analyze\n(C++ 'analyze': MergeSort + Greedy + DP + Backtracking + Route)"]
    A --> P["Player Selects Delivery"]
    P --> ACC["POST /api/game/:gameId/deliveries/accept\n(C++ 'route': validates reachability, deadline, time, battery)"]
    ACC --> R["Optional: POST /api/game/:gameId/road-event\n(Toggle open/closed or travelTime)"]
    R --> ADV["POST /api/game/:gameId/advance\n(C++ 'route': recomputes shortest route & updates state)"]
    ADV --> CHK{"Pending deliveries left\nand remainingTime > 0?"}
    CHK -- "Yes" --> A
    CHK -- "No / End Shift" --> RES["GET /api/game/:gameId/results"]
```

---

## 3. Express REST API Reference

Base prefix: `/api` (`backend/src/app.ts`, `healthRoutes.ts`, `gameRoutes.ts`).

| Method | Path | Request Body | Success | Key Error Responses |
|---|---|---|---|---|
| `GET` | `/api/health` | — | `200` `{ status: "ok", service, database, cppEngineAvailable, timestamp }` | — |
| `POST` | `/api/game/new` | `{ mapId?, difficulty? }` (`easy`/`normal`/`hard`) | `201` `GameSession` | `400 INVALID_INPUT` |
| `GET` | `/api/game/:gameId` | — | `200` `GameSession` | `404 GAME_NOT_FOUND` |
| `POST` | `/api/game/:gameId/analyze` | — | `200` C++ `analyze` JSON | `404 GAME_NOT_FOUND`, `503 ENGINE_NOT_READY`, `500 ENGINE_FAILURE` |
| `POST` | `/api/game/:gameId/deliveries/accept` | `{ requestId }` | `200` `GameSession` | `400 INVALID_INPUT`, `404 GAME_NOT_FOUND`/`REQUEST_NOT_FOUND`, `409 GAME_ALREADY_FINISHED`/`DELIVERY_ALREADY_ACTIVE`/`REQUEST_NOT_PENDING`/`DEADLINE_MISSED`/`NO_ROUTE`/`INSUFFICIENT_TIME`/`INSUFFICIENT_BATTERY`, `503 ENGINE_NOT_READY` |
| `POST` | `/api/game/:gameId/advance` | `{ action }` (`complete_current_delivery` or `end_shift`) | `200` `GameSession` | `400 INVALID_INPUT`, `404 GAME_NOT_FOUND`/`REQUEST_NOT_FOUND`, `409 GAME_ALREADY_FINISHED`/`NO_ACTIVE_DELIVERY`/`NO_ROUTE`/`INSUFFICIENT_TIME`/`INSUFFICIENT_BATTERY`, `503 ENGINE_NOT_READY` |
| `POST` | `/api/game/:gameId/road-event` | `{ from, to, open, travelTime? }` | `200` `GameSession` | `400 INVALID_INPUT`, `404 GAME_NOT_FOUND`/`ROAD_NOT_FOUND`, `409 GAME_ALREADY_FINISHED` |
| `GET` | `/api/game/:gameId/results` | — | `200` shift summary (`score`, `elapsedTime`, `completedCount`, `expiredCount`, `pendingCount`, `deliveries`) | `404 GAME_NOT_FOUND` |

### Node-to-C++ Bridge (`cppEngineService.ts`)
- Checks binary existence (`env.cppEngine.executablePath`, default `../engine/build/clockwork_engine.exe`). Missing binary returns HTTP `503 ENGINE_NOT_READY`.
- Spawns child process, writes JSON to `stdin`, parses single JSON object from `stdout`, maps non-zero exit / invalid JSON / `3000ms` timeout to HTTP `500 ENGINE_FAILURE`.
- Detailed schemas are documented in [`docs/json-protocol.md`](./json-protocol.md).

---

## 4. Persistence & In-Memory Fallback
- **MySQL (`backend/src/config/db.ts`, `backend/sql/schema.sql`):** Uses a `mysql2/promise` connection pool (`connectTimeout: 2000ms`).
- **Fallback (`backend/src/services/gameRepository.ts`):** When MySQL is unreachable (e.g., `ECONNREFUSED`), operations fall back transparently to an in-memory `Map` and mark `session.storage = 'memory'` so local development and automated API tests run without requiring a live MySQL daemon.

---

## 5. React Frontend Structure & Behavior (`frontend/src/`)

| Route | Page Component | Purpose |
|---|---|---|
| `/` | `LandingPage.jsx` | Project overview, live backend health badge, entry to Setup or Demo |
| `/setup` | `GameSetupPage.jsx` | City map & difficulty (`easy`/`normal`/`hard`) selection, live shift creation |
| `/play` | `GameplayPage.jsx` | Interactive `CityMap` (SVG graph, route highlight, road toggle), `CourierStatusPanel`, `DeliveryBoard`, Accept / Next Turn / End Shift |
| `/insights` | `InsightsPage.jsx` | Live 5-section algorithm breakdown (Merge Sort, Greedy, DP, Backtracking, Dijkstra) + shift-start baseline comparison |
| `/results` | `ResultsPage.jsx` | Final shift summary (`GET /api/game/:gameId/results` when live) and replay navigation |

- **Session Restoration & Race Protection (`useGameActions.js`):** Stores `clockwork_active_game_id` and `clockwork_baseline_<gameId>` in `sessionStorage`. On initialization (`MainLayout.jsx`), restores the active session via `GET /api/game/:gameId` and guards async analysis updates with `latestAnalysisRequestId` and active-ID checks. Stale `404` sessions are cleared cleanly.
- **Demo / Offline Mode (`demoData.js`):** If the backend is unavailable, users can inspect static demo data clearly badged as `Demo Preview`; state-mutating live actions require the Express backend.

---

## 6. Deployment Readiness & Status
- **Current Status:** **Not deployed** (local development configuration only).
- **Current Defaults:** `backend/.env.example` uses `CPP_ENGINE_PATH=../engine/build/clockwork_engine.exe`, `PORT=4000`, `CORS_ORIGIN=*`; `frontend/.env.example` uses `VITE_API_BASE_URL=http://localhost:4000`.
- **Cloud Hosting Note:** Deploying the backend to a Linux host requires compiling `engine/src/main.cpp` and algorithm sources into a Linux binary (without `.exe`) and setting `CPP_ENGINE_PATH` accordingly, along with setting `VITE_API_BASE_URL` and `CORS_ORIGIN` for production URLs.
