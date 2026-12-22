import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BatteryCharging,
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  HelpCircle,
  Navigation,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Shuffle,
  Smile,
  Sparkles,
  TrafficCone,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import CityMap from './components/CityMap';
import SystemOverviewTab from './components/SystemOverviewTab';
import AlgorithmsGuideTab from './components/AlgorithmsGuideTab';
import { INITIAL_DELIVERIES, NODES, ROADS } from './data/cityMap';
import { computeFloydWarshall } from './utils/pathfinding';
import {
  backtrackTour,
  dpKnapsackOrders,
  mergeSortDeliveries,
  runSyllabusComparison,
} from './utils/daaAlgorithms';

const WAVES = [
  INITIAL_DELIVERIES,
  [
    { id: 'E', nodeId: 0, label: 'Order E', reward: 25, deadline: 14 },
    { id: 'F', nodeId: 9, label: 'Order F', reward: 40, deadline: 22 },
    { id: 'G', nodeId: 15, label: 'Order G', reward: 35, deadline: 18 },
  ],
  [
    { id: 'H', nodeId: 3, label: 'Order H', reward: 40, deadline: 20 },
    { id: 'I', nodeId: 14, label: 'Order I', reward: 50, deadline: 24 },
    { id: 'J', nodeId: 19, label: 'Order J', reward: 60, deadline: 28 },
  ],
];

const DEPOT_NODE_ID = 5;

export default function App() {
  const [courierNodeId, setCourierNodeId] = useState(DEPOT_NODE_ID);
  const [courierPos, setCourierPos] = useState({
    x: NODES[DEPOT_NODE_ID].x,
    y: NODES[DEPOT_NODE_ID].y,
  });
  const [courierAngle, setCourierAngle] = useState(0);
  const [targetNodeId, setTargetNodeId] = useState(11);
  const [isMoving, setIsMoving] = useState(false);
  const [autoSim, setAutoSim] = useState(false);

  const [timeLeft, setTimeLeft] = useState(75);
  const [battery, setBattery] = useState(100);
  const [score, setScore] = useState(0);
  const [satisfaction, setSatisfaction] = useState(100);
  const [waveIndex, setWaveIndex] = useState(0);
  const [customOrderCount, setCustomOrderCount] = useState(1);

  const [blockedRoads, setBlockedRoads] = useState(() => new Set());
  const [trafficRoads, setTrafficRoads] = useState(() => new Set());
  const [interactionMode, setInteractionMode] = useState('route');
  const [showCompare, setShowCompare] = useState(false);
  const [showHelp, setShowHelp] = useState(true);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'system' | 'algorithms'

  // Add Delivery Request Form State
  const [showAddOrder, setShowAddOrder] = useState(false);
  const [newOrderNode, setNewOrderNode] = useState(7);
  const [newOrderReward, setNewOrderReward] = useState(35);
  const [newOrderDeadline, setNewOrderDeadline] = useState(18);

  const [eventMessage, setEventMessage] = useState({
    type: 'info',
    text: 'EV Unit ready at Central Depot. Select a delivery request, click "+ Add Request" to inject new tasks, or enable Auto-Dispatch.',
  });

  const [deliveries, setDeliveries] = useState(() =>
    WAVES[0].map((d) => ({ ...d, status: 'pending' }))
  );

  const animFrameRef = useRef(null);

  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  // Divide & Conquer (Merge Sort) on pending deliveries by deadline
  const sortedPending = useMemo(() => {
    const pending = deliveries.filter((d) => d.status === 'pending');
    return mergeSortDeliveries(pending);
  }, [deliveries]);

  const completedDeliveries = useMemo(
    () => deliveries.filter((d) => d.status === 'delivered' || d.status === 'expired'),
    [deliveries]
  );

  const hasExpiring = useMemo(
    () => deliveries.some((d) => d.status === 'expiring'),
    [deliveries]
  );

  // Floyd-Warshall All-Pairs Shortest Path Matrix (recomputed whenever roads change)
  const floydMatrix = useMemo(
    () => computeFloydWarshall(NODES, ROADS, blockedRoads, trafficRoads),
    [blockedRoads, trafficRoads]
  );

  // Active shortest route from Floyd-Warshall matrix
  const activeRoute = useMemo(
    () => floydMatrix.getPath(courierNodeId, targetNodeId),
    [floydMatrix, courierNodeId, targetNodeId]
  );

  // Nearest Charging Station helper (O(1) lookup per charger)
  const nearestCharger = useMemo(() => {
    const chargers = NODES.filter((n) => n.type === 'charger');
    let best = null;
    for (const c of chargers) {
      const r = floydMatrix.getPath(courierNodeId, c.id);
      if (r.reachable && (!best || r.totalTime < best.route.totalTime)) {
        best = { node: c, route: r };
      }
    }
    return best;
  }, [floydMatrix, courierNodeId]);

  // Syllabus DAA Advisors: 0/1 Knapsack (DP) + Backtracking Tour (powered by Floyd matrix)
  const advisor = useMemo(() => {
    const dp = dpKnapsackOrders(floydMatrix, courierNodeId, sortedPending, timeLeft);
    const backtracking = backtrackTour(
      floydMatrix,
      courierNodeId,
      sortedPending,
      timeLeft,
      battery
    );
    const benchmark = runSyllabusComparison(
      floydMatrix,
      courierNodeId,
      sortedPending,
      timeLeft
    );
    return { dp, backtracking, benchmark };
  }, [floydMatrix, courierNodeId, sortedPending, timeLeft, battery]);

  // Check game end states (wait for 2s expiring animation before finishing)
  const allWavesCleared =
    waveIndex >= WAVES.length - 1 && sortedPending.length === 0 && !hasExpiring;
  const isTimeOut = timeLeft <= 0 && sortedPending.length > 0;
  const canReachAnyOrder = sortedPending.some((d) => {
    const timeCost = floydMatrix.dist[courierNodeId][d.nodeId];
    const batCost = floydMatrix.bat[courierNodeId][d.nodeId];
    return timeCost <= timeLeft && batCost <= battery;
  });
  const canReachCharger =
    nearestCharger &&
    nearestCharger.route.totalBattery <= battery &&
    nearestCharger.route.totalTime <= timeLeft &&
    courierNodeId !== nearestCharger.node.id;
  const isStranded =
    !isMoving && !hasExpiring && sortedPending.length > 0 && !canReachAnyOrder && !canReachCharger;
  const isGameOver = !isMoving && !hasExpiring && (allWavesCleared || isTimeOut || isStranded);

  // Convert 'expiring' -> 'expired' after 2 seconds of node animation
  useEffect(() => {
    if (!hasExpiring) return;
    const timer = setTimeout(() => {
      setDeliveries((prev) =>
        prev.map((d) => (d.status === 'expiring' ? { ...d, status: 'expired' } : d))
      );
    }, 2000);
    return () => clearTimeout(timer);
  }, [hasExpiring]);

  // Auto-advance to next batch when current batch is cleared (after any expiring animation)
  useEffect(() => {
    if (isMoving || hasExpiring || sortedPending.length > 0) return;
    if (waveIndex < WAVES.length - 1 && timeLeft > 0 && battery > 0) {
      const nextWaveIdx = waveIndex + 1;
      const nextOrders = WAVES[nextWaveIdx].map((d) => ({ ...d, status: 'pending' }));
      setWaveIndex(nextWaveIdx);
      setDeliveries((prev) => [...prev, ...nextOrders]);
      setTargetNodeId(nextOrders[0].nodeId);
      setEventMessage({
        type: 'success',
        text: `Batch ${waveIndex + 1} completed! Incoming Batch ${nextWaveIdx + 1} of ${WAVES.length} queued.`,
      });
    }
  }, [isMoving, hasExpiring, sortedPending.length, waveIndex, timeLeft, battery]);

  const dispatchToRoute = useCallback(
    (routeToRun) => {
      if (isMoving || isGameOver || !routeToRun?.reachable || routeToRun.path.length < 2) return;
    if (battery < routeToRun.totalBattery || timeLeft < routeToRun.totalTime) return;

      const pathNodes = routeToRun.path.map((id) => NODES.find((n) => n.id === id));
      const segmentCount = pathNodes.length - 1;
      const durationPerSegment = 320;
      const totalDuration = segmentCount * durationPerSegment;
      const startTime = performance.now();

      setIsMoving(true);

      const step = (now) => {
        const elapsed = Math.max(0, now - startTime);
        const progress = Math.min(Math.max(elapsed / totalDuration, 0), 1);
        const exactSegment = progress * segmentCount;
        const segIndex = Math.max(0, Math.min(Math.floor(exactSegment), segmentCount - 1));
        const segT = Math.min(Math.max(exactSegment - segIndex, 0), 1);
        const easedT = segT < 0.5 ? 2 * segT * segT : 1 - Math.pow(-2 * segT + 2, 2) / 2;

        const from = pathNodes[segIndex];
        const to = pathNodes[segIndex + 1];
        if (from && to) {
          const angleDeg = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
          setCourierAngle(angleDeg);
          setCourierPos({
            x: from.x + (to.x - from.x) * easedT,
            y: from.y + (to.y - from.y) * easedT,
          });
        }

        if (progress < 1) {
          animFrameRef.current = requestAnimationFrame(step);
        } else {
          const destNode = pathNodes[pathNodes.length - 1];
          const tripTime = routeToRun.totalTime;

          // Compute cumulative arrival time at every node along the path (for en-route deliveries)
          const arrivalTimeByNode = new Map();
          let cumTime = 0;
          arrivalTimeByNode.set(routeToRun.path[0], 0);
          for (let i = 0; i < routeToRun.roadIds.length; i++) {
            const roadObj = ROADS.find((r) => r.id === routeToRun.roadIds[i]);
            const segTime = roadObj
              ? roadObj.time * (trafficRoads.has(roadObj.id) ? 2 : 1)
              : 0;
            cumTime += segTime;
            arrivalTimeByNode.set(routeToRun.path[i + 1], cumTime);
          }

          setCourierNodeId(destNode.id);
          setCourierPos({ x: destNode.x, y: destNode.y });
          setTimeLeft((t) => Math.max(0, t - tripTime));

          let newBat = Math.max(0, battery - routeToRun.totalBattery);
          let recharged = false;
          if (destNode.type === 'charger') {
            newBat = Math.min(100, newBat + 50);
            recharged = true;
          }
          setBattery(newBat);

          const deliveredOrders = [];
          const expiredNames = [];

          const updatedDeliveries = deliveries.map((d) => {
            if (d.status !== 'pending') return d;
            const passTime = arrivalTimeByNode.get(d.nodeId);
            if (passTime !== undefined && passTime <= d.deadline) {
              deliveredOrders.push({
                ...d,
                enRoute: d.nodeId !== destNode.id,
              });
              return {
                ...d,
                status: 'delivered',
                deadline: Math.max(0, d.deadline - passTime),
              };
            }
            const remainingDeadline = d.deadline - tripTime;
            const minTimeFromHere = floydMatrix.dist[destNode.id][d.nodeId];
            const isImpossibleSLA =
              minTimeFromHere !== Infinity && minTimeFromHere > remainingDeadline;

            if (remainingDeadline <= 0 || passTime !== undefined || isImpossibleSLA) {
              expiredNames.push(d.id);
              return { ...d, status: 'expiring', deadline: 0 };
            }
            return { ...d, deadline: remainingDeadline };
          });

          setDeliveries(updatedDeliveries);

          const gainedValue = deliveredOrders.reduce((sum, d) => sum + d.reward, 0);
          if (gainedValue > 0) setScore((s) => s + gainedValue);
          if (expiredNames.length > 0) {
            setSatisfaction((sat) => Math.max(0, sat - expiredNames.length * 15));
          }

          const parts = [];
          if (deliveredOrders.length > 0) {
            const labels = deliveredOrders
              .map((d) => `${d.id}${d.enRoute ? ' (en route)' : ''}`)
              .join(' & ');
            parts.push(`Completed Request ${labels} (+${gainedValue} value).`);
          }
          if (recharged) parts.push(`Recharged +50% EV battery at ${destNode.name}.`);
          if (expiredNames.length > 0) parts.push(`Request ${expiredNames.join(', ')} missed SLA deadline (-15% SLA).`);
          if (parts.length === 0) parts.push(`EV Unit arrived at ${destNode.name} (${tripTime}m).`);

          setEventMessage({
            type:
              expiredNames.length > 0
                ? 'warning'
                : deliveredOrders.length > 0 || recharged
                ? 'success'
                : 'info',
            text: parts.join(' '),
          });

          setIsMoving(false);
        }
      };

      animFrameRef.current = requestAnimationFrame(step);
    },
    [isMoving, isGameOver, battery, timeLeft, deliveries, trafficRoads]
  );

  // Auto-Simulation loop: AI automatically picks best next move & dispatches
  useEffect(() => {
    if (!autoSim || isMoving || isGameOver || sortedPending.length === 0) return;

    const timer = setTimeout(() => {
      // Recharge if battery is low
      if (battery <= 28 && nearestCharger && nearestCharger.node.id !== courierNodeId) {
        if (nearestCharger.route.totalBattery <= battery && nearestCharger.route.totalTime <= timeLeft) {
          setTargetNodeId(nearestCharger.node.id);
          dispatchToRoute(nearestCharger.route);
          return;
        }
      }

      // Follow Backtracking tour first, else earliest-deadline order
      const nextOrder = advisor.backtracking.sequence[0] || sortedPending[0];

      if (nextOrder) {
        const route = floydMatrix.getPath(courierNodeId, nextOrder.nodeId);
        if (route.reachable && route.totalBattery <= battery && route.totalTime <= timeLeft) {
          setTargetNodeId(nextOrder.nodeId);
          dispatchToRoute(route);
        } else {
          setAutoSim(false);
        }
      }
    }, 550);

    return () => clearTimeout(timer);
  }, [
    autoSim,
    isMoving,
    isGameOver,
    sortedPending,
    battery,
    timeLeft,
    courierNodeId,
    nearestCharger,
    advisor,
    floydMatrix,
    dispatchToRoute,
  ]);

  const handleRoadClick = (roadId) => {
    if (isMoving || isGameOver) return;

    if (interactionMode === 'traffic') {
      const willAdd = !trafficRoads.has(roadId);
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
      setEventMessage({
        type: 'warning',
        text: willAdd
          ? `Traffic spike on road ${roadId} (2× delay). Routes & AI Advisor recalculated!`
          : `Traffic cleared on road ${roadId}.`,
      });
      return;
    }

    const willBlock = !blockedRoads.has(roadId);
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
    setEventMessage({
      type: willBlock ? 'danger' : 'info',
      text: willBlock
        ? `Road ${roadId} blocked! Floyd-Warshall all-pairs matrix recalculated.`
        : `Road ${roadId} reopened! Floyd-Warshall all-pairs matrix updated.`,
    });
  };

  const handleNodeClick = (nodeId) => {
    if (isMoving || isGameOver) return;
    setTargetNodeId(nodeId);
  };

  const handleAddCustomOrder = (e) => {
    e.preventDefault();
    const id = `X${customOrderCount}`;
    const node = NODES[Number(newOrderNode)];
    const newOrder = {
      id,
      nodeId: Number(newOrderNode),
      label: `Order ${id}`,
      reward: Number(newOrderReward),
      deadline: Number(newOrderDeadline),
      status: 'pending',
    };
    setDeliveries((prev) => [...prev, newOrder]);
    setCustomOrderCount((c) => c + 1);
    setTargetNodeId(newOrder.nodeId);
    setShowAddOrder(false);
    setEventMessage({
      type: 'info',
      text: `Added Request ${id} at ${node.name} (Value: +${newOrder.reward}, SLA: ${newOrder.deadline}m). Queue & Optimizer updated.`,
    });
  };

  const handleAddRandomOrder = () => {
    const validNodes = NODES.filter((n) => n.id !== courierNodeId && n.type !== 'depot');
    const pick = validNodes[Math.floor(Math.random() * validNodes.length)];
    const routeTime = floydMatrix.dist[courierNodeId][pick.id];
    const travel = routeTime !== Infinity ? routeTime : 12;
    // Real-world pricing: base fee (10) + distance rate (3 per minute)
    const reward = 10 + travel * 3;
    // Real-world SLA deadline: 1.6x shortest travel time (minimum 8m)
    const deadline = Math.max(8, Math.ceil(travel * 1.6));
    const id = `R${customOrderCount}`;

    setDeliveries((prev) => [
      ...prev,
      { id, nodeId: pick.id, label: `Request ${id}`, reward, deadline, status: 'pending' },
    ]);
    setCustomOrderCount((c) => c + 1);
    setTargetNodeId(pick.id);
    setEventMessage({
      type: 'info',
      text: `New Request ${id} at ${pick.name} (Value: +${reward} = 10 + 3×${travel}m, SLA: ${deadline}m).`,
    });
  };

  const handleReset = () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    setIsMoving(false);
    setAutoSim(false);
    setCourierNodeId(DEPOT_NODE_ID);
    setCourierPos({ x: NODES[DEPOT_NODE_ID].x, y: NODES[DEPOT_NODE_ID].y });
    setCourierAngle(0);
    setTargetNodeId(11);
    setTimeLeft(75);
    setBattery(100);
    setScore(0);
    setSatisfaction(100);
    setWaveIndex(0);
    setCustomOrderCount(1);
    setBlockedRoads(new Set());
    setTrafficRoads(new Set());
    setDeliveries(WAVES[0].map((d) => ({ ...d, status: 'pending' })));
    setEventMessage({
      type: 'info',
      text: 'Dispatch cycle reset at Central Depot. Select a request or enable Auto-Dispatch.',
    });
  };

  const targetNode = NODES.find((n) => n.id === targetNodeId);
  const targetOrder = sortedPending.find((d) => d.nodeId === targetNodeId);
  const hasEnoughBattery = battery >= activeRoute.totalBattery;
  const hasEnoughTime = timeLeft >= activeRoute.totalTime;
  const canDispatch =
    !isMoving &&
    !isGameOver &&
    activeRoute.reachable &&
    activeRoute.path.length > 1 &&
    hasEnoughBattery &&
    hasEnoughTime;

  return (
    <div className="app-shell">
      {/* Top Navbar with Brand + Main Tabs */}
      <header className="top-bar">
        <div className="brand">
          <div className="brand-icon">
            <Zap size={18} />
          </div>
          <div>
            <h1>Clockwork Courier</h1>
            <p className="subtitle">Smart City EV Dispatch & Route Optimization System</p>
          </div>
        </div>

        <nav className="main-tabs" role="tablist" aria-label="Main sections">
          <button
            className={`main-tab ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            1. What the System Is
          </button>
          <button
            className={`main-tab ${activeTab === 'system' ? 'active' : ''}`}
            onClick={() => setActiveTab('system')}
          >
            2. Dispatch System
          </button>
          <button
            className={`main-tab ${activeTab === 'algorithms' ? 'active' : ''}`}
            onClick={() => setActiveTab('algorithms')}
          >
            3. How Algorithms Work
          </button>
        </nav>
      </header>

      {activeTab === 'overview' && (
        <SystemOverviewTab
          onLaunchSystem={() => setActiveTab('system')}
          onOpenAlgorithms={() => setActiveTab('algorithms')}
        />
      )}

      {activeTab === 'algorithms' && <AlgorithmsGuideTab />}

      {activeTab === 'system' && (
        <>
          {/* Live Fleet Telemetry HUD */}
          <div className="top-bar hud-subbar">
            <div className="batch-label">
              <strong>Batch {waveIndex + 1}/{WAVES.length}</strong>
              <span className="subtitle">Live EV Telemetry</span>
            </div>

            <div className="hud-stats">
              <div className="stat-pill">
                <Clock size={16} className="stat-icon primary" />
                <div>
                  <span className="stat-label">Fleet Window</span>
                  <span className="stat-value">{timeLeft}m</span>
                </div>
              </div>

              <div className={`stat-pill ${battery <= 25 ? 'stat-danger' : ''}`}>
                <BatteryCharging size={16} className="stat-icon green" />
                <div>
                  <span className="stat-label">EV Battery</span>
                  <span className="stat-value">{battery}%</span>
                </div>
              </div>

              <div className="stat-pill">
                <Sparkles size={16} className="stat-icon amber" />
                <div>
                  <span className="stat-label">Value Delivered</span>
                  <span className="stat-value">{score}</span>
                </div>
              </div>

              <div className="stat-pill">
                <Smile size={16} className="stat-icon primary" />
                <div>
                  <span className="stat-label">SLA On-Time</span>
                  <span className="stat-value">{satisfaction}%</span>
                </div>
              </div>

              <button
                className={`btn-sim ${autoSim ? 'active' : ''}`}
                onClick={() => setAutoSim((s) => !s)}
                disabled={isGameOver}
                title="Toggle Automated EV Dispatch"
              >
                {autoSim ? <Pause size={15} /> : <Bot size={15} />}
                <span>{autoSim ? 'Pause Auto' : 'Auto-Dispatch'}</span>
              </button>

              <button className="btn-reset" onClick={() => setShowHelp((h) => !h)} title="System Overview">
                <HelpCircle size={15} />
                <span className="hide-mobile">Overview</span>
              </button>

              <button className="btn-reset" onClick={handleReset} title="Reset dispatch cycle">
                <RotateCcw size={15} />
                <span className="hide-mobile">Reset</span>
              </button>
            </div>
          </div>

          {/* System Overview */}
      {showHelp && (
        <section className="onboarding-banner">
          <div className="onboarding-steps">
            <div className="onboard-step">
              <span className="step-num">1</span>
              <div>
                <strong>Select or Automate:</strong> Choose any delivery request or enable <strong>Auto-Dispatch</strong> to let the optimizer route the EV from Depot.
              </div>
            </div>
            <div className="onboard-step">
              <span className="step-num">2</span>
              <div>
                <strong>Dynamic Requests:</strong> Click <strong>+ Add Request</strong> anytime to inject new delivery tasks with custom SLA deadlines.
              </div>
            </div>
            <div className="onboard-step">
              <span className="step-num">3</span>
              <div>
                <strong>Road Incidents:</strong> Click any road to simulate a <strong>Blockage</strong> or <strong>2× Traffic</strong>—Floyd-Warshall updates all shortest paths live.
              </div>
            </div>
          </div>
          <button className="btn-close-guide" onClick={() => setShowHelp(false)} aria-label="Dismiss overview">
            <X size={16} />
          </button>
        </section>
      )}

      {/* Live Event Banner */}
      <div className={`event-banner ${eventMessage.type}`}>
        <span className="event-dot" />
        <span>{eventMessage.text}</span>
      </div>

      {/* Main Responsive Workspace */}
      <main className="workspace-grid">
        {/* Left: Large 20-Node Interactive City Map */}
        <section className="map-panel">
          <div className="map-toolbar">
            <div className="mode-tabs" role="tablist" aria-label="Map interaction mode">
              <button
                className={`mode-btn ${interactionMode === 'route' ? 'active' : ''}`}
                onClick={() => setInteractionMode('route')}
              >
                <Navigation size={14} /> Select & Block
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
                <i className="dot primary" /> Route / Shortcut
              </span>
              <span className="legend-item">
                <i className="dot amber" /> Delivery
              </span>
              <span className="legend-item">
                <i className="dot green" /> Charger (+50%⚡)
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

        {/* Right: Dispatch, Orders (+ Add Order) & DAA Advisor */}
        <aside className="side-panel">
          {battery <= 30 && nearestCharger && courierNodeId !== nearestCharger.node.id && (
            <div className="low-battery-alert">
              <AlertTriangle size={16} />
              <div>
                <strong>Low Battery ({battery}%)!</strong> Visit {nearestCharger.node.name} (+50%⚡).
              </div>
              <button className="btn-mini" onClick={() => setTargetNodeId(nearestCharger.node.id)}>
                Go Charge
              </button>
            </div>
          )}

          {/* Selected Route & Dispatch */}
          <div className="card">
            <div className="card-header">
              <h2>
                {targetOrder
                  ? `Deliver Order ${targetOrder.id}`
                  : targetNode?.type === 'charger'
                  ? `Recharge at ${targetNode.name}`
                  : `Move to ${targetNode?.name}`}
              </h2>
              <span className="badge-node">
                {NODES[courierNodeId].short} → {targetNode?.short}
              </span>
            </div>

            {activeRoute.reachable ? (
              <div className="route-details">
                <div className="route-metrics">
                  <div className="metric-box">
                    <span className="metric-label">Travel Time</span>
                    <span className={`metric-val ${!hasEnoughTime ? 'text-danger' : ''}`}>
                      {activeRoute.totalTime} mins
                    </span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-label">Battery Cost</span>
                    <span className={`metric-val ${!hasEnoughBattery ? 'text-danger' : ''}`}>
                      {activeRoute.totalBattery}%
                    </span>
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
                  onClick={() => dispatchToRoute(activeRoute)}
                >
                  <Play size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                  {isMoving
                    ? 'EV En Route...'
                    : activeRoute.path.length < 2
                    ? 'At Destination — Select Next Request'
                    : !hasEnoughBattery
                    ? 'Insufficient Battery (Route to Charger ⚡)'
                    : !hasEnoughTime
                    ? 'Insufficient Fleet Window'
                    : targetOrder
                    ? `Dispatch EV for Request ${targetOrder.id} (+${targetOrder.reward})`
                    : 'Dispatch EV Unit'}
                </button>
              </div>
            ) : (
              <div className="route-blocked-alert">
                Road blocked! Unblock a road to reach {targetNode?.name}.
              </div>
            )}
          </div>

          {/* Active Requests + Add Request */}
          <div className="card">
            <div className="card-header">
              <h2>Active Requests ({sortedPending.length})</h2>
              <div className="header-actions">
                <button
                  className="btn-mini"
                  onClick={handleAddRandomOrder}
                  disabled={isGameOver}
                  title="Simulate incoming delivery request using distance-based pricing"
                >
                  <Shuffle size={12} /> Incoming
                </button>
                <button
                  className="btn-mini primary-fill"
                  onClick={() => setShowAddOrder((s) => !s)}
                  disabled={isGameOver}
                >
                  <Plus size={12} /> Add Request
                </button>
              </div>
            </div>

            {showAddOrder && (
              <form className="add-order-form" onSubmit={handleAddCustomOrder}>
                <div className="form-row">
                  <label>
                    Destination
                    <select
                      value={newOrderNode}
                      onChange={(e) => setNewOrderNode(e.target.value)}
                    >
                      {NODES.filter((n) => n.id !== DEPOT_NODE_ID).map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.short} · {n.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="form-row two-col">
                  <label>
                    Reward (pts)
                    <input
                      type="number"
                      min="5"
                      max="100"
                      step="5"
                      value={newOrderReward}
                      onChange={(e) => setNewOrderReward(e.target.value)}
                    />
                  </label>
                  <label>
                    Deadline (min)
                    <input
                      type="number"
                      min="5"
                      max="60"
                      value={newOrderDeadline}
                      onChange={(e) => setNewOrderDeadline(e.target.value)}
                    />
                  </label>
                </div>
                <div className="form-actions">
                  <button type="submit" className="btn-mini primary-fill">
                    Spawn Request
                  </button>
                  <button
                    type="button"
                    className="btn-mini"
                    onClick={() => setShowAddOrder(false)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="delivery-list">
              {sortedPending.map((d) => {
                const node = NODES[d.nodeId];
                const tripTime = floydMatrix.dist[courierNodeId][d.nodeId];
                const reachable = tripTime !== Infinity;
                const isSelected = targetNodeId === d.nodeId;
                const willMiss = !reachable || tripTime > d.deadline;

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
                        <div className={`order-meta ${willMiss ? 'text-danger' : ''}`}>
                          Due in {d.deadline}m · Trip:{' '}
                          {reachable ? `${tripTime}m` : 'Blocked'}
                        </div>
                      </div>
                    </div>
                    <div className="delivery-right">
                      <span className="reward-tag">+{d.reward} val</span>
                      <span className="status-tag">{isSelected ? 'Selected' : 'Select'}</span>
                    </div>
                  </button>
                );
              })}

              {completedDeliveries.length > 0 && (
                <div className="history-pills">
                  {completedDeliveries.map((d) => (
                    <span key={d.id} className={`history-pill ${d.status}`}>
                      {d.status === 'delivered' ? <CheckCircle2 size={11} /> : <X size={11} />}{' '}
                      Order {d.id} ({d.status})
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Simplified Syllabus DAA Advisor */}
          <div className="card">
            <div className="card-header">
              <h2>
                <Cpu size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                Route & Dispatch Optimizer
              </h2>
              <button className="btn-link" onClick={() => setShowCompare((s) => !s)}>
                <BarChart3 size={13} /> {showCompare ? 'Hide' : 'Compare'}
              </button>
            </div>

            <div className="advisor-grid">
              <div className="advisor-row">
                <div>
                  <span className="algo-tag bt">Backtracking</span>
                  <span className="algo-desc">
                    {advisor.backtracking.sequence.length > 0
                      ? `Tour: ${advisor.backtracking.sequence.map((d) => d.id).join(' → ')} (${advisor.backtracking.bestReward} pts)`
                      : 'No valid multi-stop tour'}
                  </span>
                </div>
                {advisor.backtracking.sequence.length > 0 && (
                  <button
                    className="btn-mini"
                    onClick={() => setTargetNodeId(advisor.backtracking.sequence[0].nodeId)}
                  >
                    Follow
                  </button>
                )}
              </div>

              <div className="advisor-row">
                <div>
                  <span className="algo-tag dp">0/1 Knapsack</span>
                  <span className="algo-desc">
                    Max {advisor.dp.maxReward} pts ({advisor.dp.chosenIds.join(', ') || 'None'})
                  </span>
                </div>
              </div>
            </div>

            {showCompare && (
              <div className="compare-box">
                <div className="compare-title">Syllabus Efficiency Comparison</div>
                <table className="compare-table">
                  <thead>
                    <tr>
                      <th>Problem</th>
                      <th>Fast (Syllabus)</th>
                      <th>Slow (Naive)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Order Batch</td>
                      <td>
                        0/1 Knapsack O(nT): {advisor.benchmark.dp.reward}pt ({advisor.benchmark.dp.timeMs}ms)
                      </td>
                      <td>
                        Brute-Force O(2ⁿ): {advisor.benchmark.bruteForce.reward}pt ({advisor.benchmark.bruteForce.timeMs}ms)
                      </td>
                    </tr>
                    <tr>
                      <td>Next Urgent</td>
                      <td>Min-Heap O(log n): Order {advisor.benchmark.heapTop}</td>
                      <td>Bubble/Selection Sort O(n²)</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </aside>
      </main>
        </>
      )}

      {/* Dispatch Cycle Summary Modal */}
      {isGameOver && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-icon">
              <Trophy size={28} />
            </div>
            <h2>
              {allWavesCleared
                ? 'Dispatch Cycle Complete'
                : isTimeOut
                ? 'Fleet Window Closed'
                : 'EV Range Exceeded'}
            </h2>
            <p className="modal-subtitle">
              {allWavesCleared
                ? 'All 3 delivery batches processed across the 20-node smart city network.'
                : isTimeOut
                ? 'The 75-minute operational fleet window has ended.'
                : 'Remaining EV battery is insufficient to reach pending requests or a charging station.'}
            </p>

            <div className="modal-stats">
              <div className="modal-stat">
                <span>Value Delivered</span>
                <strong>{score}</strong>
              </div>
              <div className="modal-stat">
                <span>SLA On-Time</span>
                <strong>{satisfaction}%</strong>
              </div>
              <div className="modal-stat">
                <span>Completed</span>
                <strong>
                  {deliveries.filter((d) => d.status === 'delivered').length} / {deliveries.length}
                </strong>
              </div>
            </div>

            <button className="btn-primary" onClick={handleReset}>
              <RotateCcw size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
              Reset Dispatch Cycle
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
