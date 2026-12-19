# Clockwork Courier — C++ JSON CLI Protocol Specification

This document defines the `stdin`/`stdout` JSON contract between the Node.js/Express backend (`backend/src/services/cppEngineService.ts`, `gameService.ts`) and the C++ CLI executable (`engine/build/clockwork_engine.exe`).

---

## 1. Transport & Process Rules

- **Input:** One UTF-8 JSON object written to `stdin` (EOF-terminated).
- **Output:** One UTF-8 JSON object written to `stdout`.
- **Errors & Diagnostics:** All error messages and debug logs must be written strictly to `stderr`, never mixed into `stdout`.
- **Exit Codes:**
  - `0`: Valid JSON request processed and valid JSON response written to `stdout`.
  - Non-zero (`1` / `2`): Malformed JSON, missing/invalid required fields, or unsupported `command`. `cppEngineService.ts` maps non-zero exit codes or malformed `stdout` JSON to HTTP `500 ENGINE_FAILURE` (or `503 ENGINE_NOT_READY` if binary is absent).

---

## 2. Request Schema (`analyze` Command)

Matches `gameService.ts` (`analyzeGame`):

```json
{
  "command": "analyze",
  "nodeCount": 8,
  "gameState": {
    "currentNode": 0,
    "currentTime": 0,
    "remainingTime": 60,
    "remainingBattery": 90,
    "score": 0
  },
  "roads": [
    {
      "from": 0,
      "to": 1,
      "travelTime": 4,
      "energyCost": 3,
      "open": true
    }
  ],
  "deliveries": [
    {
      "id": 1,
      "pickupNode": -1,
      "destinationNode": 3,
      "reward": 35,
      "deadline": 15,
      "serviceTime": 2,
      "estimatedEnergy": 6,
      "status": "pending"
    }
  ]
}
```

### Request Validation & Edge-Case Rules
1. **`command`:** Required string. Currently `"analyze"`. Any other value causes non-zero exit and `stderr` error message.
2. **`nodeCount` (optional integer):**
   - If provided: must be `>= 1`; every node index (`gameState.currentNode`, `road.from`, `road.to`, `delivery.destinationNode`) must be in `[0, nodeCount - 1]`.
   - If omitted (current `gameService.ts` behavior): `JsonAdapter` infers `nodeCount = max(0, maxVertexIndex) + 1` across `gameState.currentNode`, `roads`, and non-negative `delivery.destinationNode` values.
3. **`gameState`:** Required object with integer fields `currentNode`, `currentTime`, `remainingTime` (`>= 0`), `remainingBattery` (`>= 0`), and optional `score` (default `0`).
4. **`roads`:** Required array (may be empty). Each item must have `from` (int), `to` (int), `travelTime` (int `>= 0`), `energyCost` (int `>= 0`), and `open` (boolean, default `true`).
   - **Blocked roads:** When `open == false`, `JsonAdapter` adds the road and calls `graph.blockRoad(from, to)`.
   - Invalid road endpoints (`< 0`, `>= nodeCount`, `from == to`, or duplicate road definitions) cause validation failure (non-zero exit, `stderr`).
5. **`deliveries`:** Required array (may be empty `[]`). Each item requires:
   - `id` (int, unique within `deliveries`), `destinationNode` (int), `reward` (int `>= 0`), `deadline` (int), `serviceTime` (int `>= 0`), `estimatedEnergy` (int `>= 0`), `status` (string: `"pending"`, `"accepted"`, `"completed"`, `"expired"`, `"rejected"` — unknown status is rejected), and optional `pickupNode` (int, default `-1`).
   - **Invalid node references:** Negative or out-of-range `destinationNode` fails validation if `nodeCount` is exceeded, or is rejected cleanly according to the algorithm's input validation rules.
6. **Malformed JSON / Missing Fields:** Caught via `nlohmann::json::parse` / field checks; prints descriptive error to `stderr` and exits with code `1`.

---

## 3. Response Schema (`stdout`)

Designed for `GameplayPage.jsx` (`analysisResult?.route?.nodes`), `InsightsPage.jsx`, and Blueprint Section 11.3:

```json
{
  "command": "analyze",
  "sortedDeliveries": [
    {
      "id": 1,
      "pickupNode": -1,
      "destinationNode": 3,
      "reward": 35,
      "deadline": 15,
      "serviceTime": 2,
      "estimatedEnergy": 6,
      "status": "pending"
    }
  ],
  "mergeSort": {
    "batchSize": 1,
    "comparisons": 0,
    "mergeOperations": 0
  },
  "greedyRecommendation": {
    "hasRecommendation": true,
    "requestId": 1,
    "priorityScore": 2.916667,
    "estimatedTravelTime": 8,
    "estimatedTotalTime": 10,
    "estimatedEnergy": 6,
    "feasibleCount": 1,
    "inspectedCount": 1,
    "reason": "..."
  },
  "dynamicProgramming": {
    "validInput": true,
    "selectedRequestIds": [1],
    "maximumReward": 35,
    "estimatedTime": 10,
    "estimatedEnergy": 6,
    "eligibleCount": 1,
    "statesEvaluated": 5561,
    "note": "..."
  },
  "backtracking": {
    "validInput": true,
    "feasible": true,
    "fullSetFeasible": true,
    "sequence": [1],
    "bestReward": 35,
    "totalTimeUsed": 10,
    "totalEnergyUsed": 12,
    "recursiveCalls": 2,
    "prunedBranches": 0,
    "note": "..."
  },
  "route": {
    "reachable": true,
    "nodes": [0, 1, 3],
    "travelTime": 8,
    "energyCost": 6
  }
}
```

### Empty Deliveries Behavior
When `deliveries` is `[]`:
- `sortedDeliveries` is `[]`, `mergeSort.batchSize = 0`.
- `greedyRecommendation.hasRecommendation = false`, `requestId = -1`.
- `dynamicProgramming.validInput = true`, `selectedRequestIds = []`, `maximumReward = 0`.
- `backtracking.validInput = true`, `feasible = true`, `fullSetFeasible = true`, `sequence = []`, `bestReward = 0`.
- `route` is `{ "reachable": false, "nodes": [], "travelTime": 0, "energyCost": 0 }`.

---

## 4. Request & Response Schema (`route` Command)

The `"route"` command runs `findShortestRoute(graph, sourceNode, destinationNode)` directly (`O((V + E) log V)`) without running Merge Sort, Greedy, DP, or Backtracking. Use `"analyze"` for full multi-paradigm insights and `"route"` for fast single-destination route validation/execution.

### Request
```json
{
  "command": "route",
  "nodeCount": 8,
  "sourceNode": 0,
  "destinationNode": 7,
  "roads": [
    {
      "from": 0,
      "to": 1,
      "travelTime": 4,
      "energyCost": 3,
      "open": true
    }
  ]
}
```

### Reachable Response (exit code `0`)
```json
{
  "command": "route",
  "reachable": true,
  "travelTime": 4,
  "energyCost": 3,
  "nodes": [0, 1]
}
```

### Unreachable Response (exit code `0`)
```json
{
  "command": "route",
  "reachable": false,
  "travelTime": 0,
  "energyCost": 0,
  "nodes": []
}
```

### `route` Validation & Error Behavior (exit code `1`, `stderr`)
- Rejects missing/non-integer/overflowing/negative `sourceNode` or `destinationNode`.
- Rejects `nodeCount < 1` or any vertex index `>= nodeCount` (if `nodeCount` is omitted, infers `max(sourceNode, destinationNode, road endpoints) + 1`).
- Rejects invalid `roads` entries, negative weights, self-loops, and duplicate roads; ignores `open: false` roads during Dijkstra.
- Disconnected or blocked destinations with valid indices return exit code `0` with `reachable: false`.
