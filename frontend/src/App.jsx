import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  BatteryCharging,
  Clock,
  Cpu,
  Navigation,
  Plus,
  RotateCcw,
  ShieldAlert,
  Smile,
  Sparkles,
  TrafficCone,
  Zap,
} from 'lucide-react';
import CityMap from './components/CityMap';
import { INITIAL_DELIVERIES, NODES, ROADS } from './data/cityMap';
import { findShortestPath } from './utils/pathfinding';
import {
  backtrackDeliverySequence,
  dpOptimalBatch,
  greedyNextDelivery,
  mergeSortDeliveries,
  runEfficiencyComparison,
  SegmentTree,
} from './utils/daaAlgorithms';

const WAVE_POOL = [
  { nodeId: 0, reward: 20, deadline: 12 },
  { nodeId: 2, reward: 35, deadline: 15 },
  { nodeId: 6, reward: 25, deadline: 14 },
  { nodeId: 8, reward: 20, deadline: 12 },
  { nodeId: 10, reward: 40, deadline: 18 },
  { nodeId: 11, reward: 55, deadline: 22 },
];

export default function App() {
  const [courierNodeId, setCourierNodeId] = useState(4);
  const [courierPos, setCourierPos] = useState({ x: NODES[4].x, y: NODES[4].y });
  const [courierAngle, setCourierAngle] = useState(0);
  const [targetNodeId, setTargetNodeId] = useState(1);
  const [isMoving, setIsMoving] = useState(false);

  const [timeLeft, setTimeLeft] = useState(60);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [battery, setBattery] = useState(100);
  const [score, setScore] = useState(0);
  const [satisfaction, setSatisfaction] = useState(100);

  const [blockedRoads, setBlockedRoads] = useState(() => new Set());
  const [trafficRoads, setTrafficRoads] = useState(() => new Set());
  const [interactionMode, setInteractionMode] = useState('route');
  const [showCompare, setShowCompare] = useState(false);
  const [waveCounter, setWaveCounter] = useState(1);

  const [deliveries, setDeliveries] = useState(() =>
    INITIAL_DELIVERIES.map((d) => ({ ...d, status: 'pending' }))
  );

  const animFrameRef = useRef(null);

  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  // Segment Tree tracking live road-network costs
  const segmentTreeStats = useMemo(() => {
    const liveCosts = ROADS.map((r) =>
      blockedRoads.has(r.id) ? 999 : trafficRoads.has(r.id) ? r.time * 2 : r.time
    );
    const tree = new SegmentTree(liveCosts);
    return {
      totalCost: tree.queryTotalCost(),
      maxCost: tree.queryMaxCost(),
    };
  }, [blockedRoads, trafficRoads]);

  // Divide & Conquer (Merge Sort) on pending deliveries by deadline
  const sortedPending = useMemo(() => {
    const pending = deliveries.filter((d) => d.status === 'pending');
    return mergeSortDeliveries(pending);
  }, [deliveries]);

  // Active Dijkstra route
  const activeRoute = useMemo(
    () =>
      findShortestPath(
        NODES,
        ROADS,
        courierNodeId,
        targetNodeId,
        blockedRoads,
        trafficRoads
      ),
    [courierNodeId, targetNodeId, blockedRoads, trafficRoads]
  );

  // DAA Advisors: Greedy, DP, and Backtracking
  const advisor = useMemo(() => {
    const greedy = greedyNextDelivery(
      NODES,
      ROADS,
      courierNodeId,
      sortedPending,
      timeLeft,
      battery,
      blockedRoads,
      trafficRoads
    );
    const dp = dpOptimalBatch(
      NODES,
      ROADS,
      courierNodeId,
      sortedPending,
      timeLeft,
      blockedRoads,
      trafficRoads
    );
    const backtracking = backtrackDeliverySequence(
      NODES,
      ROADS,
      courierNodeId,
      sortedPending,
      timeLeft,
      battery,
      blockedRoads,
      trafficRoads
    );
    const benchmark = runEfficiencyComparison(
      NODES,
      ROADS,
      courierNodeId,
      sortedPending,
      timeLeft,
      battery,
      blockedRoads,
      trafficRoads
    );
    return { greedy, dp, backtracking, benchmark };
  }, [courierNodeId, sortedPending, timeLeft, battery, blockedRoads, trafficRoads]);

  const handleRoadClick = (roadId) => {
    if (isMoving) return;

    if (interactionMode === 'traffic') {
      setTrafficRoads((prev) => {
        const next = new Set(prev);
        if (next.has(roadId)) next.delete(roadId);
        else next.add(roadId);
        return next;
      });
      setBlockedRoads((prev) => {
        const next = new Set(prev);
        next.delete(roadId);
        return next;
      });
      return;
    }

    setBlockedRoads((prev) => {
      const next = new Set(prev);
      if (next.has(roadId)) next.delete(roadId);
      else next.add(roadId);
      return next;
    });
    setTrafficRoads((prev) => {
      const next = new Set(prev);
      next.delete(roadId);
      return next;
    });
  };

  const handleNodeClick = (nodeId) => {
    if (isMoving) return;
    setTargetNodeId(nodeId);
  };

  const handleDispatch = () => {
    if (isMoving || !activeRoute.reachable || activeRoute.path.length < 2) return;
    if (battery < activeRoute.totalBattery || timeLeft < activeRoute.totalTime) return;

    const pathNodes = activeRoute.path.map((id) => NODES.find((n) => n.id === id));
    const segmentCount = pathNodes.length - 1;
    const durationPerSegment = 380;
    const totalDuration = segmentCount * durationPerSegment;
    const startTime = performance.now();

    setIsMoving(true);

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / totalDuration, 1);
      const exactSegment = progress * segmentCount;
      const segIndex = Math.min(Math.floor(exactSegment), segmentCount - 1);
      const segT = exactSegment - segIndex;
      const easedT = segT < 0.5 ? 2 * segT * segT : 1 - Math.pow(-2 * segT + 2, 2) / 2;

      const from = pathNodes[segIndex];
      const to = pathNodes[segIndex + 1];
      const angleDeg = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
      setCourierAngle(angleDeg);
      setCourierPos({
        x: from.x + (to.x - from.x) * easedT,
        y: from.y + (to.y - from.y) * easedT,
      });

      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        const destNode = pathNodes[pathNodes.length - 1];
        const tripTime = activeRoute.totalTime;
        const newElapsed = elapsedTime + tripTime;

        setCourierNodeId(destNode.id);
        setCourierPos({ x: destNode.x, y: destNode.y });
        setTimeLeft((t) => Math.max(0, t - tripTime));
        setElapsedTime(newElapsed);
        setBattery((b) => {
          const remaining = Math.max(0, b - activeRoute.totalBattery);
          return destNode.type === 'charger' ? Math.min(100, remaining + 50) : remaining;
        });

        // Hash Map style O(1) delivery status update & deadline expiration check
        let expiredCount = 0;
        setDeliveries((prev) =>
          prev.map((d) => {
            if (d.status !== 'pending') return d;
            const remainingDeadline = d.deadline - tripTime;
            if (d.nodeId === destNode.id) {
              if (remainingDeadline >= 0) {
                setScore((s) => s + d.reward);
                return { ...d, status: 'delivered', deadline: Math.max(0, remainingDeadline) };
              }
              expiredCount++;
              return { ...d, status: 'expired', deadline: 0 };
            }
            if (remainingDeadline <= 0) {
              expiredCount++;
              return { ...d, status: 'expired', deadline: 0 };
            }
            return { ...d, deadline: remainingDeadline };
          })
        );

        if (expiredCount > 0) {
          setSatisfaction((sat) => Math.max(0, sat - expiredCount * 15));
        }

        setIsMoving(false);
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
  };

  const handleSpawnWave = () => {
    const letters = 'DEFGHIJKLMNOPQRSTUVWXYZ';
    const nextLetter = letters[(waveCounter - 1) % letters.length] || `W${waveCounter}`;
    const template = WAVE_POOL[(waveCounter - 1) % WAVE_POOL.length];
    const nextTemplate = WAVE_POOL[waveCounter % WAVE_POOL.length];

    const newOrders = [
      {
        id: nextLetter,
        nodeId: template.nodeId,
        label: `Order ${nextLetter}`,
        reward: template.reward,
        deadline: template.deadline,
        status: 'pending',
      },
      {
        id: `${nextLetter}2`,
        nodeId: nextTemplate.nodeId,
        label: `Order ${nextLetter}2`,
        reward: nextTemplate.reward,
        deadline: nextTemplate.deadline,
        status: 'pending',
      },
    ];

    setDeliveries((prev) => [...prev, ...newOrders]);
    setWaveCounter((w) => w + 1);
  };

  const handleReset = () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    setIsMoving(false);
    setCourierNodeId(4);
    setCourierPos({ x: NODES[4].x, y: NODES[4].y });
    setCourierAngle(0);
    setTargetNodeId(1);
    setTimeLeft(60);
    setElapsedTime(0);
    setBattery(100);
    setScore(0);
    setSatisfaction(100);
    setWaveCounter(1);
    setBlockedRoads(new Set());
    setTrafficRoads(new Set());
    setDeliveries(INITIAL_DELIVERIES.map((d) => ({ ...d, status: 'pending' })));
  };

  const targetNode = NODES.find((n) => n.id === targetNodeId);
  const canDispatch =
    !isMoving &&
    activeRoute.reachable &&
    activeRoute.path.length > 1 &&
    battery >= activeRoute.totalBattery &&
    timeLeft >= activeRoute.totalTime;

  return (
    <div className="app-shell">
      {/* Top HUD */}
      <header className="top-bar">
        <div className="brand">
          <div className="brand-icon">
            <Zap size={18} />
          </div>
          <div>
            <h1>Clockwork Courier</h1>
            <p className="subtitle">Smart City Delivery Optimization · DAA Engine</p>
          </div>
        </div>

        <div className="hud-stats">
          <div className="stat-pill">
            <Clock size={16} className="stat-icon primary" />
            <div>
              <span className="stat-label">Time</span>
              <span className="stat-value">{timeLeft}m</span>
            </div>
          </div>

          <div className="stat-pill">
            <BatteryCharging size={16} className="stat-icon green" />
            <div>
              <span className="stat-label">Battery</span>
              <span className="stat-value">{battery}%</span>
            </div>
          </div>

          <div className="stat-pill">
            <Sparkles size={16} className="stat-icon amber" />
            <div>
              <span className="stat-label">Score</span>
              <span className="stat-value">{score} pts</span>
            </div>
          </div>

          <div className="stat-pill">
            <Smile size={16} className="stat-icon primary" />
            <div>
              <span className="stat-label">Satisfaction</span>
              <span className="stat-value">{satisfaction}%</span>
            </div>
          </div>

          <button className="btn-reset" onClick={handleReset} title="Reset simulation">
            <RotateCcw size={15} />
            <span className="hide-mobile">Reset</span>
          </button>
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <main className="workspace-grid">
        {/* Left: Interactive 2D City Map */}
        <section className="map-panel">
          <div className="map-toolbar">
            <div className="mode-tabs" role="tablist" aria-label="Map interaction mode">
              <button
                className={`mode-btn ${interactionMode === 'route' ? 'active' : ''}`}
                onClick={() => setInteractionMode('route')}
              >
                <Navigation size={14} /> Route & Block
              </button>
              <button
                className={`mode-btn ${interactionMode === 'block' ? 'active danger' : ''}`}
                onClick={() => setInteractionMode('block')}
              >
                <ShieldAlert size={14} /> Block Road
              </button>
              <button
                className={`mode-btn ${interactionMode === 'traffic' ? 'active warning' : ''}`}
                onClick={() => setInteractionMode('traffic')}
              >
                <TrafficCone size={14} /> Traffic (2×)
              </button>
            </div>

            <div className="map-legend">
              <span className="legend-item">
                <i className="dot primary" /> Hub / Route
              </span>
              <span className="legend-item">
                <i className="dot amber" /> Delivery
              </span>
              <span className="legend-item">
                <i className="dot green" /> Charger
              </span>
            </div>
          </div>

          <CityMap
            courierPos={courierPos}
            courierAngle={courierAngle}
            courierNodeId={courierNodeId}
            targetNodeId={targetNodeId}
            activeRoute={activeRoute}
            blockedRoads={blockedRoads}
            trafficRoads={trafficRoads}
            deliveries={deliveries}
            interactionMode={interactionMode}
            onRoadClick={handleRoadClick}
            onNodeClick={handleNodeClick}
          />
        </section>

        {/* Right: Route Preview, DAA Advisor & Delivery Queue */}
        <aside className="side-panel">
          {/* Selected Route Card */}
          <div className="card">
            <div className="card-header">
              <h2>Selected Route (Dijkstra)</h2>
              <span className="badge-node">
                {NODES[courierNodeId].short} → {targetNode?.short}
              </span>
            </div>

            {activeRoute.reachable ? (
              <div className="route-details">
                <div className="route-metrics">
                  <div className="metric-box">
                    <span className="metric-label">Travel Time</span>
                    <span className="metric-val">{activeRoute.totalTime} mins</span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-label">Battery Cost</span>
                    <span className="metric-val">{activeRoute.totalBattery}%</span>
                  </div>
                </div>
                <div className="path-chain">
                  {activeRoute.path.map((id, idx) => (
                    <React.Fragment key={id}>
                      <span className="path-chip">{NODES[id].short}</span>
                      {idx < activeRoute.path.length - 1 && (
                        <span className="path-arrow">→</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
                <button
                  className="btn-primary"
                  disabled={!canDispatch}
                  onClick={handleDispatch}
                >
                  {isMoving
                    ? 'Courier En Route...'
                    : activeRoute.path.length < 2
                    ? 'Already at Destination'
                    : 'Dispatch Courier'}
                </button>
              </div>
            ) : (
              <div className="route-blocked-alert">
                No path available! Unblock a road to reconnect {targetNode?.name}.
              </div>
            )}
          </div>

          {/* DAA Algorithm Advisor Card */}
          <div className="card">
            <div className="card-header">
              <h2>
                <Cpu size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                DAA Algorithm Advisor
              </h2>
              <button
                className="btn-link"
                onClick={() => setShowCompare((s) => !s)}
              >
                <BarChart3 size={13} /> {showCompare ? 'Hide' : 'Compare'}
              </button>
            </div>

            <div className="advisor-grid">
              <div className="advisor-row">
                <div>
                  <span className="algo-tag greedy">Greedy</span>
                  <span className="algo-desc">
                    {advisor.greedy
                      ? `Order ${advisor.greedy.delivery.id} (${advisor.greedy.route.totalTime}m)`
                      : 'No feasible pick'}
                  </span>
                </div>
                {advisor.greedy && (
                  <button
                    className="btn-mini"
                    onClick={() => setTargetNodeId(advisor.greedy.delivery.nodeId)}
                  >
                    Select
                  </button>
                )}
              </div>

              <div className="advisor-row">
                <div>
                  <span className="algo-tag dp">DP O(nT)</span>
                  <span className="algo-desc">
                    Max {advisor.dp.maxReward} pts ({advisor.dp.chosenIds.join(', ') || 'None'})
                  </span>
                </div>
              </div>

              <div className="advisor-row">
                <div>
                  <span className="algo-tag bt">Backtrack</span>
                  <span className="algo-desc">
                    {advisor.backtracking.sequence.length > 0
                      ? `${advisor.backtracking.sequence.map((d) => d.id).join(' → ')} (${advisor.backtracking.bestReward} pts)`
                      : 'No valid sequence'}
                  </span>
                </div>
                {advisor.backtracking.sequence.length > 0 && (
                  <button
                    className="btn-mini"
                    onClick={() => setTargetNodeId(advisor.backtracking.sequence[0].nodeId)}
                  >
                    Next
                  </button>
                )}
              </div>

              <div className="advisor-row">
                <div>
                  <span className="algo-tag seg">SegTree</span>
                  <span className="algo-desc">
                    <Activity size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                    Max edge: {segmentTreeStats.maxCost >= 999 ? 'Blocked' : `${segmentTreeStats.maxCost}m`}
                  </span>
                </div>
              </div>
            </div>

            {showCompare && (
              <div className="compare-box">
                <div className="compare-title">Faster vs. Slower Approaches</div>
                <table className="compare-table">
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>DAA (Fast)</th>
                      <th>Naive (Slow)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Batch Max</td>
                      <td>
                        DP {advisor.benchmark.dp.reward}pt ({advisor.benchmark.dp.timeMs}ms)
                      </td>
                      <td>
                        Brute {advisor.benchmark.bruteForce.reward}pt ({advisor.benchmark.bruteForce.timeMs}ms)
                      </td>
                    </tr>
                    <tr>
                      <td>Urgent Pick</td>
                      <td>Min-Heap {advisor.benchmark.heap.complexity}</td>
                      <td>Re-sort {advisor.benchmark.resort.complexity}</td>
                    </tr>
                    <tr>
                      <td>Sequence</td>
                      <td>BT {advisor.benchmark.backtracking.reward}pt</td>
                      <td>FCFS {advisor.benchmark.fcfs.reward}pt</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Active Deliveries (Merge Sorted by Deadline) */}
          <div className="card">
            <div className="card-header">
              <h2>Deliveries (Merge Sort)</h2>
              <button className="btn-mini" onClick={handleSpawnWave} disabled={isMoving}>
                <Plus size={12} /> Wave
              </button>
            </div>

            <div className="delivery-list">
              {sortedPending.map((d) => {
                const node = NODES[d.nodeId];
                const routeToOrder = findShortestPath(
                  NODES,
                  ROADS,
                  courierNodeId,
                  d.nodeId,
                  blockedRoads,
                  trafficRoads
                );
                const isSelected = targetNodeId === d.nodeId;

                return (
                  <button
                    key={d.id}
                    className={`delivery-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => setTargetNodeId(d.nodeId)}
                    disabled={isMoving}
                  >
                    <div className="delivery-left">
                      <span className="order-badge">{d.id}</span>
                      <div>
                        <div className="order-title">{node.name}</div>
                        <div className="order-meta">
                          Deadline: {d.deadline}m · ETA:{' '}
                          {routeToOrder.reachable ? `${routeToOrder.totalTime}m` : 'Blocked'}
                        </div>
                      </div>
                    </div>
                    <div className="delivery-right">
                      <span className="reward-tag">+{d.reward} pts</span>
                      <span className="status-tag">Select</span>
                    </div>
                  </button>
                );
              })}

              {sortedPending.length === 0 && (
                <div className="empty-deliveries">
                  All deliveries cleared! Click <strong>+ Wave</strong> to spawn new orders.
                </div>
              )}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
