# Clockwork Courier — Complete Project Guide

> **Smart City Electric Courier Dispatch & Route Optimization System**  
> **Team:** Team Void (`Kolli Sai Siddu`, `Prathamesh Patil`, `Siya Shekhawat`)  
> **Alignment:** Sustainable Cities & Communities (United Nations Goal 11)

---

## 1. What This Project Is

**Clockwork Courier** is an interactive smart-city delivery dispatch simulator built to demonstrate **Design and Analysis of Algorithms (DAA)** concepts in a real-world urban logistics scenario.

You manage an electric courier starting at **Central Depot (Node 5)** across a **30-intersection, 56-road** city grid with **4 charging stations**, **10 initial delivery requests (`A`–`J`)**, dynamic traffic/road blockages, battery limits, and strict delivery deadlines—all inside a single **75-minute Fleet Window**.

### Key Capabilities
- **Interactive 30-Node City Map:** Zoomable/pannable SVG map (`100%`–`260%`) with arterial roads, canal bridges, express shortcuts, parks, and buildings.
- **Live Road Incidents:** Click any road to simulate a **Road Blockage (`∞` cost)** or **2× Traffic Congestion**.
- **Combined 4-Stage Optimization Pipeline:** Combines **Floyd-Warshall**, **Merge Sort**, **0/1 Knapsack**, and **Backtracking** into a single unified recommendation (**Follow Best Combined Route**) and **Auto-Dispatch** mode.
- **Dynamic Request Management:** Add custom requests, generate sensible sample requests (**Fill Sample**), delete individual requests, or **Clear All**—with live recomputation across the entire pipeline.
- **Educational Tabs:** Dedicated tabs for **System Overview**, **Live Dispatch System**, **How Algorithms Work** (with interactive step-by-step visualizers), **Data Structures Used**, and **Team Info**.

---

## 2. Team Void

| Name | Roll No | USN |
| :--- | :--- | :--- |
| **Kolli Sai Siddu** | `658` | `01FE25BCS418` |
| **Prathamesh Patil** | `620` | `01FE25BCS343` |
| **Siya Shekhawat** | `653` | `01FE25BCS413` |

---

## 3. City Network & Map Specifications

Defined in `frontend/src/data/cityMap.js`:
- **Grid Size:** `6 × 5` (`30` intersections, `1440 × 930` SVG canvas).
- **Roads:** `56` bidirectional roads, including:
  - Standard East-West & North-South avenues (`3–4 mins`, `6–8%` battery).
  - Canal bridges across Clockwork Canal (`5 mins`, `10%` battery).
  - Diagonal Express Shortcuts (`4–5 mins`, `7–9%` battery).
- **Special Nodes:**
  - **Central Depot:** Node `5` (`DEPOT`) — starting point of the courier.
  - **4 Charging Stations:**
    - Node `6`: Greenway Charge (`CHG1`)
    - Node `13`: Eastside Charge (`CHG2`)
    - Node `17`: South Charge (`CHG3`)
    - Node `22`: Bayview Charge (`CHG4`)
- **Initial 10 Single-Cycle Orders (`A`–`J`):**
  - `A` (Node 1, `+15` value, `10m` deadline)
  - `E` (Node 0, `+25` value, `14m` deadline)
  - `C` (Node 11, `+30` value, `16m` deadline)
  - `G` (Node 15, `+35` value, `20m` deadline)
  - `H` (Node 3, `+40` value, `24m` deadline)
  - `D` (Node 18, `+45` value, `28m` deadline)
  - `F` (Node 9, `+40` value, `32m` deadline)
  - `I` (Node 14, `+50` value, `36m` deadline)
  - `B` (Node 4, `+55` value, `40m` deadline)
  - `J` (Node 19, `+60` value, `44m` deadline)

---

## 4. System Rules & Formulas

### A. Fleet Window & Deadlines
- **Starting Fleet Window:** `75m` (single cycle).
- **Trip Time Deduction:**
  $$\text{timeLeft} = \max(0, \text{timeLeft} - \text{tripTime})$$
- **Deadline Decay:** After every trip, all remaining pending requests update:
  $$\text{deadline} = \text{deadline} - \text{tripTime}$$
- **Along-the-Way (En-Route) Delivery:** If the courier passes through a node that has a pending request and $\text{arrivalTime}[\text{node}] \le \text{deadline}$, that request is delivered automatically en route (2-second green celebration animation).

### B. Battery & Smart Charging
- **Starting Battery:** `100%`.
- **Standard Road Drain:** `2%` per minute (`time × 2`).
- **Shortcut Road Drain:** `7%` for `4m` shortcuts, `9%` for `5m` bridge shortcuts.
- **Charging Formula:** Stopping at any green charger (`CHG1`–`CHG4`) restores `+50%`:
  $$\text{battery} = \min(100, \text{battery} + 50)$$
- **Smart-Charge Trigger (Auto-Dispatch & Optimizer Button):** Automatically recommends or diverts to `nearestCharger` when:
  1. $\text{battery} \le 28\%$, **OR**
  2. Backtracking finds no valid tour with the current battery, **OR**
  3. The next recommended order requires more battery than currently available ($\text{nextOrderBattery} > \text{battery}$).

### C. Traffic & Road Blockages
- **Block Road:** Edge is excluded from Floyd-Warshall ($\text{cost} = \infty$), forcing live rerouting across all `30 × 30` pairs.
- **Traffic (2×):**
  $$\text{edgeTime} = \text{baseTime} \times 2$$
  $$\text{edgeBattery} = \text{round}(\text{baseBattery} \times 1.5)$$

### D. Sample Request Pricing (`Fill Sample`)
When clicking **Fill Sample**, a random (preferably unused) destination node is selected and priced using Floyd-Warshall's shortest travel time $t$ from the courier's current node (fallback $12\text{m}$ if unreachable):
$$\text{Value} = 10 + 3 \times t$$
$$\text{Deadline} = \max\left(8,\; \lceil 1.6 \times t \rceil\right)$$

### E. On-Time Rate & Missed Deadlines
- **Starting On-Time Rate:** `100%`.
- **Missed Condition:** A pending request expires if $\text{remainingDeadline} \le 0$, if passed after its deadline, or if it becomes impossible to reach from the destination ($\text{dist}[\text{dest}][\text{node}] > \text{remainingDeadline}$).
- **Penalty:** Plays a 2-second red shake/fade animation and deducts `15%` per missed request:
  $$\text{On-Time Rate} = \max(0, \text{On-Time Rate} - 15\% \times \text{missedCount})$$

### F. Cycle End Conditions
The **Dispatch Cycle Summary** modal appears when the courier is idle, animations have finished, and any of the following occur:
1. **Dispatch Cycle Complete:** At least one order existed and all pending requests are resolved (`sortedPending.length === 0`).
2. **Fleet Window Closed:** `timeLeft <= 0` with pending requests remaining.
3. **Battery Range Exceeded:** No pending request and no charging station is reachable with remaining `battery` and `timeLeft`.

---

## 5. Algorithms & How They Work Together

### Individual Algorithms

| Algorithm | File / Function | Complexity | Role in System |
| :--- | :--- | :--- | :--- |
| **Floyd-Warshall** | `pathfinding.js` (`computeFloydWarshall`) | `O(V³)` build, `O(1)` query | Precomputes all-pairs shortest time, battery, and `nextNode[][]` paths across all `30` nodes whenever roads change. |
| **Merge Sort** | `daaAlgorithms.js` (`mergeSortDeliveries`) | `O(n log n)` | Sorts pending requests by ascending `deadline` (tie-break: higher `reward`) so urgent requests stay at the front. |
| **0/1 Knapsack (DP)** | `daaAlgorithms.js` (`dpKnapsackOrders`) | `O(n · T)` | Scans all `n` pending requests and selects the maximum-value subset fitting inside remaining Fleet Window `T`. |
| **Backtracking** | `daaAlgorithms.js` (`backtrackTour`) | Pruned `7`-stop DFS | Sequences the Knapsack-selected subset into the optimal chained multi-stop tour, pruning on deadline, window, or battery overflow. |
| **Min-Heap** | `daaAlgorithms.js` (`MinHeap`) | `O(1)` peek, `O(log n)` pop | Used in the **Compare** benchmark (`runSyllabusComparison`) to contrast `O(log n)` urgent extraction vs `O(n²)` naive sorting. |

### Combined 4-Stage Pipeline Flow
1. **Floyd-Warshall** builds the `30 × 30` time and battery matrices whenever road blockages or `2×` traffic change.
2. **Merge Sort** orders all pending requests by earliest deadline (`sortedPending`).
3. **0/1 Knapsack** scans **all** `sortedPending` requests (10+ orders) using Floyd-Warshall travel times and outputs the highest-value feasible subset (`knapsackOrders`).
4. **Backtracking** takes **only `knapsackOrders`** (up to 7 candidates) and finds the exact deadline-safe, battery-safe stop sequence (`advisor.backtracking.sequence`).

> **Why this pipeline works well:** Backtracking is capped at `7` candidates (`7! = 5,040` max orderings) to stay instant (`< 1ms`). Without Knapsack, high-value orders past index `7` (such as `I`, `B`, `J`) would be ignored until earlier orders finished. With **Merge Sort → 0/1 Knapsack → Backtracking**, Knapsack scans all `n` orders first and feeds the best candidates into Backtracking.

---

## 6. Data Structures Used

Implemented across `cityMap.js`, `pathfinding.js`, `daaAlgorithms.js`, `App.jsx`, and `CityMap.jsx`:

1. **Weighted Undirected Graph (`NODES[]` & `ROADS[]`):** Models the 30 intersections and 56 bidirectional edges with time and battery weights.
2. **2D All-Pairs Matrices (`dist[][]`, `bat[][]`, `nextNode[][]`, `nextRoad[][]`):** `30 × 30` arrays enabling `O(1)` distance/battery lookups and path reconstruction.
3. **2D Dynamic Programming Table (`dp[n + 1][T + 1]`):** Stores subproblem rewards for 0/1 Knapsack in `O(n · T)` and reconstructs `chosenIds`.
4. **Hash Sets & Lookup Maps (`Set` & `Map`):**
   - `blockedRoads` & `trafficRoads` (`Set`) for `O(1)` incident checks.
   - `arrivalTimeByNode`, `nodeMap`, `deliveryByNode`, `deliveringByNode`, `expiringByNode` (`Map`) for `O(1)` en-route delivery and rendering lookups.
5. **Min-Heap (`MinHeap` flat array):** Complete binary tree stored in an array (`parent = (i - 1) / 2`) for `O(log n)` extraction in the efficiency comparison.
6. **Recursion Call Stack (`seq[]`) & Visited Array (`used[]`):** Tracks the active multi-stop candidate tour and prevents revisiting orders during Backtracking.

---

## 7. Application Tabs & Controls

1. **`1. What the System Is` (`SystemOverviewTab.jsx`):** Animated mini-city preview, core problem summary, smart courier logic, sustainability impact, 4-stage pipeline overview, and key metrics.
2. **`2. Dispatch System` (`App.jsx` + `CityMap.jsx`):**
   - **Map Toolbar:** `Select & Block`, `Block Road`, `Traffic (2×)`, plus map legend.
   - **Map Container:** `Zoom / Pan` toggle button (non-passive wheel zoom `100%`–`260%` + pointer/touch pan when enabled).
   - **Right Sidebar (Desktop) / Top Bar (Mobile):** Live Telemetry (`Fleet Window`, `Battery`, `Value Delivered`, `On-Time Rate`), `Auto-Dispatch`, `Overview` modal, `Reset`, **Selected Route & Dispatch**, and **Route & Dispatch Optimizer** (`Follow Best Combined Route` / `Recharge First` + `Compare`).
   - **Bottom Horizontal Strip:** **Active Requests** displayed as horizontal-scrolling vertical bars with per-request **Delete**, **Fill Sample**, **Clear All**, and **+ Add Request** (plus 2s auto-scroll & green/blue blink highlight on add).
3. **`3. How Algorithms Work` (`AlgorithmsGuideTab.jsx` + `AlgoVisualizer.jsx`):** Interactive 4-step visual walkthroughs (`Auto Play`, `Step`, `Reset`) and 3-card step breakdowns for Merge Sort, Floyd-Warshall, 0/1 Knapsack, and Backtracking.
4. **`4. Data Structures Used` (`DataStructuresTab.jsx`):** Visual cards with diagrams/tables showing each data structure and why it is used.
5. **`5. Team Info` (`TeamInfoTab.jsx`):** Profile cards for **Team Void** members.

---

## 8. Project Structure & Running Locally

```text
clockwork_courier/
├── backend/
│   └── daa_engine.cpp          # C++ DAA reference engine
├── frontend/
│   ├── index.html
│   ├── package.json
│   └── src/
│       ├── App.jsx             # Main state, simulation loop, optimizer & modals
│       ├── index.css           # Gradients, animations, responsive & touch styles
│       ├── components/
│       │   ├── CityMap.jsx             # 30-node interactive SVG map + zoom/pan
│       │   ├── SystemOverviewTab.jsx   # Tab 1: Overview
│       │   ├── AlgorithmsGuideTab.jsx  # Tab 3: Algorithm explanations
│       │   ├── AlgoVisualizer.jsx      # Tab 3: 4-step interactive visualizers
│       │   ├── DataStructuresTab.jsx   # Tab 4: Data structures visual guide
│       │   └── TeamInfoTab.jsx         # Tab 5: Team Void cards
│       ├── data/
│       │   └── cityMap.js              # 30 nodes, 56 roads, 10 initial orders
│       └── utils/
│           ├── pathfinding.js          # Floyd-Warshall O(V³) all-pairs engine
│           └── daaAlgorithms.js        # Merge Sort, Knapsack, Backtracking, MinHeap
├── package.json                # Root scripts (dev, build, cpp)
├── vercel.json                 # Vercel build & output config (frontend/dist)
└── PROJECT_GUIDE.md            # This complete guide
```

### Commands
- **Run Development Server:** `npm run dev` (runs Vite in `frontend/`)
- **Build Production Bundle:** `npm run build` (outputs to `frontend/dist`)
- **Deploy to Vercel:**
  - `vercel.json` is configured at the root (`buildCommand: "npm --prefix frontend run build"`, `outputDirectory: "frontend/dist"`).
  - Either import the GitHub repo (`seee-yaaa/DAA-PROJECT`, branch `startfromhere`) in Vercel, or run `vercel login` and `vercel --prod`.
