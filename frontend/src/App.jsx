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
  Info,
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
  Trash2,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import CityMap from './components/CityMap';
import SystemOverviewTab from './components/SystemOverviewTab';
import AlgorithmsGuideTab from './components/AlgorithmsGuideTab';
import DataStructuresTab from './components/DataStructuresTab';
import TeamInfoTab from './components/TeamInfoTab';
import { INITIAL_DELIVERIES, NODES, ROADS } from './data/cityMap';
import {
  SIMULATION_STATES,
  buildFloydAdapter,
  buildOptimizePayload,
  deriveSimulationState,
  evaluateSimulationFeasibility,
  fetchOptimization,
  shouldReoptimizeAfterTrip,
} from './api/optimizeClient';

const DEPOT_NODE_ID = 5;

export default function App() {
  const [courierNodeId, setCourierNodeId] = useState(DEPOT_NODE_ID);
  const [courierPos, setCourierPos] = useState({
    x: NODES[DEPOT_NODE_ID].x,
    y: NODES[DEPOT_NODE_ID].y,
  });
  const [courierAngle, setCourierAngle] = useState(0);
  const [targetNodeId, setTargetNodeId] = useState(DEPOT_NODE_ID);
  const [isMoving, setIsMoving] = useState(false);
  const [autoSim, setAutoSim] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [isPausing, setIsPausing] = useState(false);

  const [timeLeft, setTimeLeft] = useState(75);
  const [battery, setBattery] = useState(100);
  const [score, setScore] = useState(0);
  const [satisfaction, setSatisfaction] = useState(100);
  const [customOrderCount, setCustomOrderCount] = useState(1);

  const [blockedRoads, setBlockedRoads] = useState(() => new Set());
  const [trafficRoads, setTrafficRoads] = useState(() => new Set());
  const [interactionMode, setInteractionMode] = useState('route');
  const [showCompare, setShowCompare] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'system' | 'algorithms'

  // Add Delivery Request Form State
  const [showAddOrder, setShowAddOrder] = useState(false);
  const [newOrderNode, setNewOrderNode] = useState(7);
  const [newOrderReward, setNewOrderReward] = useState(35);
  const [newOrderDeadline, setNewOrderDeadline] = useState(18);
  const [highlightedOrderId, setHighlightedOrderId] = useState(null);

  const [eventMessage, setEventMessage] = useState({
    type: 'info',
    text: 'Courier ready at Central Depot. Select a delivery request, click "+ Add Request" to add new tasks, or click Start Simulation.',
  });

  const [deliveries, setDeliveries] = useState(() =>
    INITIAL_DELIVERIES.map((d) => ({ ...d, status: 'pending' }))
  );

  const animFrameRef = useRef(null);
  const dispatchEpochRef = useRef(0);
  const orderRefs = useRef({});
  const requestSeqRef = useRef(0);

  const [optTrigger, setOptTrigger] = useState(1);
  const [optState, setOptState] = useState({
    status: 'loading', // 'loading' | 'ready' | 'error'
    data: null,
    error: null,
    hasBenchmark: false,
  });

  const triggerReoptimize = useCallback(() => {
    setOptTrigger((v) => v + 1);
  }, []);

  const latestSnapshotRef = useRef({
    courierNodeId,
    timeLeft,
    battery,
    blockedRoads,
    trafficRoads,
    deliveries,
    showCompare,
  });
  latestSnapshotRef.current = {
    courierNodeId,
    timeLeft,
    battery,
    blockedRoads,
    trafficRoads,
    deliveries,
    showCompare,
  };

  // Explicit backend optimization lifecycle (no calls on animation ticks or timer steps)
  useEffect(() => {
    const snap = latestSnapshotRef.current;
    const controller = new AbortController();
    const reqId = ++requestSeqRef.current;

    setOptState((prev) => ({
      ...prev,
      status: 'loading',
      error: null,
    }));

    fetchOptimization(
      buildOptimizePayload({
        nodes: NODES,
        roads: ROADS,
        blockedRoads: snap.blockedRoads,
        trafficRoads: snap.trafficRoads,
        courierNodeId: snap.courierNodeId,
        timeLeft: snap.timeLeft,
        battery: snap.battery,
        deliveries: snap.deliveries,
        includeComparison: snap.showCompare,
      }),
      { signal: controller.signal }
    )
      .then((data) => {
        if (controller.signal.aborted || reqId !== requestSeqRef.current) return;
        setOptState({
          status: 'ready',
          data,
          error: null,
          hasBenchmark: Boolean(data.benchmark),
        });
      })
      .catch((err) => {
        if ((err && err.name === 'AbortError') || reqId !== requestSeqRef.current) return;
        setAutoSim(false);
        setOptState((prev) => ({
          ...prev,
          status: 'error',
          error: err?.message || 'Optimization service is unavailable.',
        }));
      });

    return () => {
      controller.abort();
    };
  }, [optTrigger]);

  // Fetch comparison benchmark only when Compare is opened and not yet cached
  useEffect(() => {
    if (showCompare && !optState.hasBenchmark && optState.status === 'ready') {
      triggerReoptimize();
    }
  }, [showCompare, optState.hasBenchmark, optState.status, triggerReoptimize]);

  useEffect(() => {
    if (!highlightedOrderId) return;
    const scrollTimer = setTimeout(() => {
      const el = orderRefs.current[highlightedOrderId];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }, 40);
    const clearTimer = setTimeout(() => {
      setHighlightedOrderId(null);
    }, 2000);
    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(clearTimer);
    };
  }, [highlightedOrderId]);

  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  // Pending deliveries ordered by backend Merge Sort (sortedPendingIds)
  const sortedPending = useMemo(() => {
    const pending = deliveries.filter((d) => d.status === 'pending');
    const orderedIds = optState.data?.sortedPendingIds;
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) return pending;

    const byId = new Map(pending.map((d) => [d.id, d]));
    const ordered = [];
    for (const id of orderedIds) {
      const item = byId.get(id);
      if (item) {
        ordered.push(item);
        byId.delete(id);
      }
    }
    for (const item of byId.values()) ordered.push(item);
    return ordered;
  }, [deliveries, optState.data]);

  const completedDeliveries = useMemo(
    () => deliveries.filter((d) => d.status === 'delivered' || d.status === 'expired'),
    [deliveries]
  );

  const hasExpiring = useMemo(
    () => deliveries.some((d) => d.status === 'expiring'),
    [deliveries]
  );

  const hasDelivering = useMemo(
    () => deliveries.some((d) => d.status === 'delivering'),
    [deliveries]
  );

  // Floyd-Warshall adapter built from authoritative C++ backend matrices
  const floydMatrix = useMemo(
    () => buildFloydAdapter(optState.data?.floydWarshall, NODES),
    [optState.data]
  );

  // Active shortest route reconstructed locally from backend nextNode/nextRoad matrices
  const activeRoute = useMemo(
    () => floydMatrix.getPath(courierNodeId, targetNodeId),
    [floydMatrix, courierNodeId, targetNodeId]
  );

  // Nearest feasible Charging Station using backend Floyd-Warshall matrices + current state
  const nearestCharger = useMemo(() => {
    const chargers = NODES.filter((n) => n.type === 'charger');
    let best = null;
    for (const c of chargers) {
      const r = floydMatrix.getPath(courierNodeId, c.id);
      if (
        r.reachable &&
        r.totalBattery <= battery &&
        r.totalTime <= timeLeft &&
        (!best || r.totalTime < best.route.totalTime)
      ) {
        best = { node: c, route: r };
      }
    }
    return best;
  }, [floydMatrix, courierNodeId, battery, timeLeft]);

  // Authoritative backend optimization results (0/1 Knapsack, Backtracking, Benchmark)
  const advisor = useMemo(() => {
    const dp = optState.data?.knapsack || { maxReward: 0, totalTime: 0, chosenIds: [] };
    const knapsackOrders = sortedPending.filter((d) => dp.chosenIds.includes(d.id));
    const bt = optState.data?.backtracking || {
      bestReward: 0,
      sequenceIds: [],
      totalTime: 0,
      totalBattery: 0,
      statesExplored: 0,
      truncated: false,
    };
    const byId = new Map(sortedPending.map((d) => [d.id, d]));
    const sequence = (bt.sequenceIds || []).map((id) => byId.get(id)).filter(Boolean);
    return {
      dp,
      knapsackOrders,
      backtracking: { ...bt, sequence },
      benchmark: optState.data?.benchmark || null,
    };
  }, [optState.data, sortedPending]);

  // Feasibility, charging decision, and end-state checks without unsafe expired-order fallback
  const feasibility = useMemo(
    () =>
      evaluateSimulationFeasibility({
        floydMatrix,
        courierNodeId,
        sortedPending,
        advisor,
        nearestCharger,
        battery,
        timeLeft,
      }),
    [floydMatrix, courierNodeId, sortedPending, advisor, nearestCharger, battery, timeLeft]
  );

  const chargerDecision = useMemo(
    () => ({
      shouldCharge: feasibility.shouldCharge,
      bestOrder: feasibility.bestOrder,
    }),
    [feasibility]
  );

  // Check game end states (wait for 2s expiring/delivering animation before finishing)
  const allOrdersCleared =
    deliveries.length > 0 && sortedPending.length === 0 && !hasExpiring && !hasDelivering;
  const isTimeOut = timeLeft <= 0 && sortedPending.length > 0;
  const canReachAnyOrder = feasibility.canReachAnyOrder;
  const canReachCharger =
    feasibility.hasTimeFeasibleOrder &&
    nearestCharger &&
    nearestCharger.route.totalBattery <= battery &&
    nearestCharger.route.totalTime <= timeLeft &&
    courierNodeId !== nearestCharger.node.id;
  const isStranded =
    optState.status === 'ready' &&
    optState.data !== null &&
    !isMoving &&
    !hasExpiring &&
    !hasDelivering &&
    sortedPending.length > 0 &&
    !canReachAnyOrder &&
    !canReachCharger;
  const isGameOver =
    optState.status === 'ready' &&
    optState.data !== null &&
    !isMoving &&
    !hasExpiring &&
    !hasDelivering &&
    (allOrdersCleared || isTimeOut || isStranded);

  const canDispatchNext = canReachAnyOrder || chargerDecision.shouldCharge;
  const simLifecycle = useMemo(
    () =>
      deriveSimulationState({
        optStatus: optState.status,
        autoSim,
        isMoving,
        isPausing,
        hasStarted,
        pendingCount: sortedPending.length,
        isGameOver,
        canDispatchNext,
      }),
    [optState.status, autoSim, isMoving, isPausing, hasStarted, sortedPending.length, isGameOver, canDispatchNext]
  );

  // Clear pending pause flag as soon as an active dispatch finishes
  useEffect(() => {
    if (!isMoving && isPausing) {
      setIsPausing(false);
    }
  }, [isMoving, isPausing]);

  // Pause automatic scheduling safely if user leaves the Dispatch System tab
  useEffect(() => {
    if (activeTab !== 'system' && autoSim) {
      setAutoSim(false);
      if (isMoving) setIsPausing(true);
    }
  }, [activeTab, autoSim, isMoving]);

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

  // Convert 'delivering' -> 'delivered' after 2 seconds of green node animation
  useEffect(() => {
    if (!hasDelivering) return;
    const timer = setTimeout(() => {
      setDeliveries((prev) =>
        prev.map((d) => (d.status === 'delivering' ? { ...d, status: 'delivered' } : d))
      );
    }, 2000);
    return () => clearTimeout(timer);
  }, [hasDelivering]);

  const dispatchToRoute = useCallback(
    (routeToRun) => {
      if (isMoving || isGameOver || !routeToRun?.reachable || routeToRun.path.length < 2) return;
      if (battery < routeToRun.totalBattery || timeLeft < routeToRun.totalTime) return;

      const dispatchEpoch = dispatchEpochRef.current;
      const pathNodes = routeToRun.path.map((id) => NODES.find((n) => n.id === id));
      const segmentCount = pathNodes.length - 1;
      const durationPerSegment = 320;
      const totalDuration = segmentCount * durationPerSegment;
      const startTime = performance.now();

      setIsMoving(true);

      const step = (now) => {
        if (dispatchEpochRef.current !== dispatchEpoch) return;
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
                status: 'delivering',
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
          if (recharged) parts.push(`Recharged +50% battery at ${destNode.name}.`);
          if (expiredNames.length > 0) parts.push(`Request ${expiredNames.join(', ')} missed deadline (-15% On-Time Rate).`);
          if (parts.length === 0) parts.push(`Courier arrived at ${destNode.name} (${tripTime}m).`);

          setEventMessage({
            type:
              expiredNames.length > 0
                ? 'warning'
                : deliveredOrders.length > 0 || recharged
                ? 'success'
                : 'info',
            text: parts.join(' '),
          });

          const remainingPending = updatedDeliveries.filter((d) => d.status === 'pending');

          // Refresh backend optimization only on recharge, off-plan dispatch, or cached tour exhaustion
          if (
            shouldReoptimizeAfterTrip({
              recharged,
              remainingPending,
              cachedSequence: advisor.backtracking.sequence,
              destNodeId: destNode.id,
            })
          ) {
            triggerReoptimize();
          }

          setIsMoving(false);
          setIsPausing(false);
        }
      };

      animFrameRef.current = requestAnimationFrame(step);
    },
    [isMoving, isGameOver, battery, timeLeft, deliveries, trafficRoads, floydMatrix, advisor, triggerReoptimize]
  );

  // Auto-Simulation loop: consumes cached backend sequence with local safety checks
  useEffect(() => {
    if (activeTab !== 'system' || !autoSim || isMoving || isGameOver || sortedPending.length === 0) return;
    if (optState.status !== 'ready') return;

    const timer = setTimeout(() => {
      if (chargerDecision.shouldCharge && nearestCharger) {
        setTargetNodeId(nearestCharger.node.id);
        dispatchToRoute(nearestCharger.route);
        return;
      }

      const nextOrder = chargerDecision.bestOrder;
      const nextRoute = nextOrder ? floydMatrix.getPath(courierNodeId, nextOrder.nodeId) : null;
      const routeClear =
        nextRoute &&
        nextRoute.reachable &&
        nextRoute.roadIds.every((id) => !blockedRoads.has(id));

      if (
        nextOrder &&
        routeClear &&
        nextRoute.totalTime <= nextOrder.deadline &&
        nextRoute.totalTime <= timeLeft &&
        nextRoute.totalBattery <= battery
      ) {
        setTargetNodeId(nextOrder.nodeId);
        dispatchToRoute(nextRoute);
      } else {
        // No feasible delivery remains; terminate Auto-Dispatch cleanly without re-requesting
        setAutoSim(false);
      }
    }, 550);

    return () => clearTimeout(timer);
  }, [
    activeTab,
    autoSim,
    isMoving,
    isGameOver,
    optState.status,
    sortedPending,
    battery,
    timeLeft,
    courierNodeId,
    nearestCharger,
    chargerDecision,
    floydMatrix,
    blockedRoads,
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
      triggerReoptimize();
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
    triggerReoptimize();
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
    setHighlightedOrderId(id);
    setShowAddOrder(false);
    triggerReoptimize();
    setEventMessage({
      type: 'info',
      text: `Added Request ${id} at ${node.name} (Value: +${newOrder.reward}, Deadline: ${newOrder.deadline}m). Queue & Optimizer updated.`,
    });
  };

  const handleAddRandomOrder = () => {
    const usedNodes = new Set(sortedPending.map((d) => d.nodeId));
    const preferredNodes = NODES.filter(
      (n) => n.id !== courierNodeId && n.type !== 'depot' && !usedNodes.has(n.id)
    );
    const validNodes =
      preferredNodes.length > 0
        ? preferredNodes
        : NODES.filter((n) => n.id !== courierNodeId && n.type !== 'depot');
    const pick = validNodes[Math.floor(Math.random() * validNodes.length)];
    const routeTime = floydMatrix.dist[courierNodeId][pick.id];
    const travel = routeTime !== Infinity ? routeTime : 12;
    // Real-world pricing: base fee (10) + distance rate (3 per minute)
    const reward = 10 + travel * 3;
    // Real-world deadline: 1.6x shortest travel time (minimum 8m)
    const deadline = Math.max(8, Math.ceil(travel * 1.6));
    const id = `R${customOrderCount}`;

    setDeliveries((prev) => [
      ...prev,
      { id, nodeId: pick.id, label: `Request ${id}`, reward, deadline, status: 'pending' },
    ]);
    setCustomOrderCount((c) => c + 1);
    setHighlightedOrderId(id);
    triggerReoptimize();
    setEventMessage({
      type: 'info',
      text: `Added sample Request ${id} at ${pick.name} (Value: +${reward}, Deadline: ${deadline}m). Queue & Optimizer recomputed.`,
    });
  };

  const handleDeleteOrder = (orderId) => {
    if (isMoving) return;
    const removed = deliveries.find((d) => d.id === orderId);
    const remainingPending = sortedPending.filter((d) => d.id !== orderId);
    setDeliveries((prev) => prev.filter((d) => d.id !== orderId));
    triggerReoptimize();
    if (remainingPending.length === 0) {
      setAutoSim(false);
      setTargetNodeId(courierNodeId);
    } else if (removed && targetNodeId === removed.nodeId) {
      setTargetNodeId(remainingPending[0].nodeId);
    }
    setEventMessage({
      type: 'info',
      text: `Deleted Request ${orderId}. Queue, 0/1 Knapsack & Backtracking route recomputed.`,
    });
  };

  const handleClearAllOrders = () => {
    if (isMoving || sortedPending.length === 0) return;
    setAutoSim(false);
    setDeliveries((prev) => prev.filter((d) => d.status !== 'pending'));
    setTargetNodeId(courierNodeId);
    triggerReoptimize();
    setEventMessage({
      type: 'info',
      text: 'Cleared all active requests and reset route. Click "Fill Sample" or "+ Add Request" to add new ones.',
    });
  };

  const handleStartSimulation = useCallback(() => {
    if (!simLifecycle.canStart) return;
    setIsPausing(false);
    setHasStarted(true);
    setAutoSim(true);
  }, [simLifecycle.canStart]);

  const handlePauseSimulation = useCallback(() => {
    if (!simLifecycle.canPause) return;
    setAutoSim(false);
    setIsPausing(isMoving);
  }, [simLifecycle.canPause, isMoving]);

  const handleResumeSimulation = useCallback(() => {
    if (!simLifecycle.canResume) return;
    setIsPausing(false);
    setHasStarted(true);
    setAutoSim(true);
  }, [simLifecycle.canResume]);

  const handleReset = () => {
    dispatchEpochRef.current += 1;
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    setIsMoving(false);
    setAutoSim(false);
    setIsPausing(false);
    setHasStarted(false);
    setCourierNodeId(DEPOT_NODE_ID);
    setCourierPos({ x: NODES[DEPOT_NODE_ID].x, y: NODES[DEPOT_NODE_ID].y });
    setCourierAngle(0);
    setTargetNodeId(DEPOT_NODE_ID);
    setTimeLeft(75);
    setBattery(100);
    setScore(0);
    setSatisfaction(100);
    setCustomOrderCount(1);
    setBlockedRoads(new Set());
    setTrafficRoads(new Set());
    setDeliveries(INITIAL_DELIVERIES.map((d) => ({ ...d, status: 'pending' })));
    triggerReoptimize();
    setEventMessage({
      type: 'info',
      text: 'Dispatch cycle reset at Central Depot. Select a request or click Start Simulation.',
    });
  };

  const targetNode = NODES.find((n) => n.id === targetNodeId);
  const targetOrder = sortedPending.find((d) => d.nodeId === targetNodeId);
  const hasEnoughBattery = battery >= activeRoute.totalBattery;
  const hasEnoughTime = timeLeft >= activeRoute.totalTime;
  const canDispatch =
    simLifecycle.canManualDispatch &&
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
            <p className="subtitle">Smart City Courier Dispatch & Route Optimization System</p>
          </div>
        </div>

        <div className="top-nav-right">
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
            <button
              className={`main-tab ${activeTab === 'datastructures' ? 'active' : ''}`}
              onClick={() => setActiveTab('datastructures')}
            >
              4. Data Structures Used
            </button>
            <button
              className={`main-tab ${activeTab === 'team' ? 'active' : ''}`}
              onClick={() => setActiveTab('team')}
            >
              5. Team Info
            </button>
          </nav>

          <button
            className="btn-info-icon"
            onClick={() => setShowRulesModal(true)}
            title="System Rules & Calculations"
            aria-label="System Rules and Calculations"
          >
            <Info size={18} />
          </button>
        </div>
      </header>

      {activeTab === 'overview' && (
        <SystemOverviewTab
          onLaunchSystem={() => setActiveTab('system')}
          onOpenAlgorithms={() => setActiveTab('algorithms')}
        />
      )}

      {activeTab === 'algorithms' && <AlgorithmsGuideTab />}

      {activeTab === 'datastructures' && <DataStructuresTab />}

      {activeTab === 'team' && <TeamInfoTab />}

      {activeTab === 'system' && (
        <>
          {/* Mobile/Tablet Telemetry HUD (hidden on desktop/laptop where it lives in right sidebar) */}
          <div className="top-bar hud-subbar mobile-hud-only">
            <div className="batch-label">
              <strong>{sortedPending.length} Active Orders</strong>
              <span className="subtitle">Live Courier Status</span>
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
                  <span className="stat-label">Battery</span>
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
                  <span className="stat-label">On-Time Rate</span>
                  <span className="stat-value">{satisfaction}%</span>
                </div>
              </div>

              <button
                className={`btn-reset ${showHelp ? 'active-toggle' : ''}`}
                onClick={() => setShowHelp((h) => !h)}
                title="Toggle System Overview"
              >
                <HelpCircle size={15} />
                <span className="hide-mobile">Overview</span>
              </button>
            </div>
          </div>

      {/* Prominent Shared Simulation Controls */}
      <section className="sim-controls-bar" aria-label="Simulation Controls">
        <div className="sim-controls-status">
          <span className="sim-controls-title">Simulation Controls</span>
          <span
            className={`sim-status-badge status-${simLifecycle.status
              .toLowerCase()
              .replace(/\s+/g, '-')}`}
          >
            {simLifecycle.status}
          </span>
        </div>

        <div className="sim-controls-buttons">
          <button
            className={`btn-sim ${simLifecycle.canStart ? 'primary-ready' : ''}`}
            onClick={handleStartSimulation}
            disabled={!simLifecycle.canStart}
            title="Start automated delivery simulation"
          >
            <Play size={14} />
            <span>Start Simulation</span>
          </button>

          <button
            className={`btn-sim ${simLifecycle.status === SIMULATION_STATES.RUNNING ? 'active' : ''}`}
            onClick={handlePauseSimulation}
            disabled={!simLifecycle.canPause}
            title="Pause after the active leg completes"
          >
            <Pause size={14} />
            <span>{simLifecycle.status === SIMULATION_STATES.PAUSING ? 'Pausing…' : 'Pause'}</span>
          </button>

          <button
            className="btn-sim"
            onClick={handleResumeSimulation}
            disabled={!simLifecycle.canResume}
            title="Resume simulation using fresh optimization"
          >
            <Bot size={14} />
            <span>Resume</span>
          </button>

          <button
            className="btn-reset"
            onClick={handleReset}
            disabled={!simLifecycle.canReset}
            title="Cancel active dispatch and reset simulation"
          >
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>
        </div>
      </section>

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

        {/* Right: Telemetry (Desktop), Dispatch & Optimizer */}
        <aside className="side-panel">
          {/* Desktop/Laptop Compact Telemetry Card */}
          <div className="card side-hud-card desktop-hud-only">
            <div className="side-hud-grid">
              <div className="stat-pill">
                <Clock size={15} className="stat-icon primary" />
                <div>
                  <span className="stat-label">Fleet Window</span>
                  <span className="stat-value">{timeLeft}m</span>
                </div>
              </div>

              <div className={`stat-pill ${battery <= 25 ? 'stat-danger' : ''}`}>
                <BatteryCharging size={15} className="stat-icon green" />
                <div>
                  <span className="stat-label">Battery</span>
                  <span className="stat-value">{battery}%</span>
                </div>
              </div>

              <div className="stat-pill">
                <Sparkles size={15} className="stat-icon amber" />
                <div>
                  <span className="stat-label">Value Delivered</span>
                  <span className="stat-value">{score}</span>
                </div>
              </div>

              <div className="stat-pill">
                <Smile size={15} className="stat-icon primary" />
                <div>
                  <span className="stat-label">On-Time Rate</span>
                  <span className="stat-value">{satisfaction}%</span>
                </div>
              </div>
            </div>

            <div className="side-hud-actions">
              <button
                className={`btn-reset ${showHelp ? 'active-toggle' : ''}`}
                onClick={() => setShowHelp((h) => !h)}
                title="Toggle System Overview"
              >
                <HelpCircle size={14} />
                <span>System Overview</span>
              </button>
            </div>
          </div>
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
                    ? 'Courier En Route...'
                    : activeRoute.path.length < 2
                    ? 'At Destination — Select Next Request'
                    : !hasEnoughBattery
                    ? 'Insufficient Battery (Route to Charger ⚡)'
                    : !hasEnoughTime
                    ? 'Insufficient Fleet Window'
                    : targetOrder
                    ? `Dispatch Courier for Request ${targetOrder.id} (+${targetOrder.reward})`
                    : 'Dispatch Courier'}
                </button>
              </div>
            ) : (
              <div className="route-blocked-alert">
                Road blocked! Unblock a road to reach {targetNode?.name}.
              </div>
            )}
          </div>

          {/* Route & Dispatch Optimizer (placed right below Dispatch so Follow is always visible without scrolling) */}
          <div className="card">
            <div className="card-header">
              <h2>
                <Cpu size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                Route & Dispatch Optimizer
              </h2>
              <div className="header-actions">
                <span
                  className={`rule-pill ${
                    optState.status === 'error'
                      ? 'danger'
                      : optState.status === 'ready'
                      ? 'green'
                      : ''
                  }`}
                >
                  {optState.status === 'loading'
                    ? 'Optimizing'
                    : optState.status === 'error'
                    ? 'Failed'
                    : 'Ready'}
                </span>
                <button className="btn-link" onClick={() => setShowCompare((s) => !s)}>
                  <BarChart3 size={13} /> {showCompare ? 'Hide' : 'Compare'}
                </button>
              </div>
            </div>

            {optState.status === 'error' ? (
              <div className="route-blocked-alert">
                <div>{optState.error}</div>
                <button
                  type="button"
                  className="btn-mini primary-fill"
                  style={{ marginTop: 8 }}
                  onClick={triggerReoptimize}
                >
                  Retry Optimization
                </button>
              </div>
            ) : (
              <div className="advisor-grid">
                <div className="advisor-row">
                  <div>
                    <span className="algo-tag dp">0/1 Knapsack</span>
                    <span className="algo-desc">
                      Best Subset: {advisor.dp.chosenIds.join(', ') || 'None'} (Max {advisor.dp.maxReward} points)
                    </span>
                  </div>
                </div>

                <div className="advisor-row">
                  <div>
                    <span className="algo-tag bt">Backtracking</span>
                    <span className="algo-desc">
                      {advisor.backtracking.sequence.length > 0
                        ? `Optimal Tour: ${advisor.backtracking.sequence.map((d) => d.id).join(' → ')} (${advisor.backtracking.bestReward} points${
                            advisor.backtracking.statesExplored
                              ? `, ${advisor.backtracking.statesExplored} states${advisor.backtracking.truncated ? ', limit reached' : ''}`
                              : ''
                          })`
                        : 'No valid multi-stop tour'}
                    </span>
                  </div>
                </div>

                {(() => {
                  const optDisabled = optState.status !== 'ready';
                  if (chargerDecision.shouldCharge && nearestCharger) {
                    return (
                      <button
                        className="btn-primary"
                        style={{ marginTop: 4 }}
                        disabled={optDisabled}
                        onClick={() => setTargetNodeId(nearestCharger.node.id)}
                      >
                        Recharge First at {nearestCharger.node.short} (+50% ⚡)
                      </button>
                    );
                  }

                  const bestOrder = advisor.backtracking.sequence[0] || advisor.knapsackOrders[0];
                  if (!bestOrder) return null;

                  return (
                    <button
                      className="btn-primary"
                      style={{ marginTop: 4 }}
                      disabled={optDisabled}
                      onClick={() => setTargetNodeId(bestOrder.nodeId)}
                    >
                      Follow Best Combined Route ({bestOrder.id})
                    </button>
                  );
                })()}
              </div>
            )}

            {showCompare && (
              <div className="compare-box">
                <div className="compare-title">Syllabus Efficiency Comparison</div>
                {advisor.benchmark ? (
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
                          0/1 Knapsack O(nT): {advisor.benchmark.dp.reward} points ({advisor.benchmark.dp.timeMs}ms)
                        </td>
                        <td>
                          Brute-Force O(2ⁿ): {advisor.benchmark.bruteForce.reward} points ({advisor.benchmark.bruteForce.timeMs}ms)
                        </td>
                      </tr>
                      <tr>
                        <td>Next Urgent</td>
                        <td>Min-Heap O(log n): Order {advisor.benchmark.heapTop}</td>
                        <td>Bubble/Selection Sort O(n²)</td>
                      </tr>
                    </tbody>
                  </table>
                ) : (
                  <div className="algo-desc">Loading comparison from C++ backend...</div>
                )}
              </div>
            )}
          </div>

        </aside>
      </main>

      {/* Active Requests: Full-Width Horizontal Strip of Vertical Request Bars */}
      <section className="card active-requests-strip">
            <div className="card-header">
              <h2>Active Requests ({sortedPending.length})</h2>
              <div className="header-actions">
                <button
                  className="btn-mini"
                  onClick={handleAddRandomOrder}
                  disabled={isGameOver}
                  title="Add a sample request with random and sensible values"
                >
                  <Shuffle size={12} /> Fill Sample
                </button>
                <button
                  className="btn-mini danger-outline"
                  onClick={handleClearAllOrders}
                  disabled={isMoving || sortedPending.length === 0}
                  title="Delete all active requests"
                >
                  <Trash2 size={12} /> Clear All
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
              <form className="add-order-form add-order-inline" onSubmit={handleAddCustomOrder}>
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
                    Reward (points)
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
              {sortedPending.length === 0 && (
                <div className="empty-deliveries">
                  No active requests. Click <strong>Fill Sample</strong> or <strong>+ Add Request</strong> to add one.
                </div>
              )}

              {sortedPending.map((d) => {
                const node = NODES[d.nodeId];
                const tripTime = floydMatrix.dist[courierNodeId][d.nodeId];
                const reachable = tripTime !== Infinity;
                const isSelected = targetNodeId === d.nodeId;
                const willMiss = !reachable || tripTime > d.deadline;

                return (
                  <div
                    key={d.id}
                    ref={(el) => {
                      if (el) orderRefs.current[d.id] = el;
                      else delete orderRefs.current[d.id];
                    }}
                    className={`delivery-item ${isSelected ? 'selected' : ''} ${highlightedOrderId === d.id ? 'newly-added' : ''}`}
                    onClick={() => !isMoving && setTargetNodeId(d.nodeId)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (!isMoving && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        setTargetNodeId(d.nodeId);
                      }
                    }}
                  >
                    <div className="delivery-bar-top">
                      <span className="order-badge">{d.id}</span>
                      <button
                        type="button"
                        className="btn-delete-req"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteOrder(d.id);
                        }}
                        disabled={isMoving}
                        title={`Delete Request ${d.id}`}
                        aria-label={`Delete Request ${d.id}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>

                    <div className="delivery-bar-body">
                      <div className="order-title">{node.name}</div>
                      <div className={`order-meta ${willMiss ? 'text-danger' : ''}`}>
                        Due: {d.deadline}m · Trip: {reachable ? `${tripTime}m` : 'Blocked'}
                      </div>
                    </div>

                    <div className="delivery-bar-foot">
                      <span className="reward-tag">+{d.reward} value</span>
                      <span className="status-tag">{isSelected ? 'Selected' : 'Select'}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {completedDeliveries.length > 0 && (
              <div className="history-pills" style={{ marginTop: 12 }}>
                {completedDeliveries.map((d) => (
                  <span key={d.id} className={`history-pill ${d.status}`}>
                    {d.status === 'delivered' ? <CheckCircle2 size={11} /> : <X size={11} />}{' '}
                    Order {d.id} ({d.status})
                  </span>
                ))}
              </div>
            )}
      </section>
        </>
      )}

      {/* System Overview Modal */}
      {showHelp && (
        <div className="modal-backdrop" onClick={() => setShowHelp(false)}>
          <div className="modal-card rules-modal" onClick={(e) => e.stopPropagation()}>
            <div className="rules-modal-header">
              <div className="rules-title-wrap">
                <span className="rules-icon-badge">
                  <HelpCircle size={18} />
                </span>
                <h2>System Overview</h2>
              </div>
              <button
                className="btn-close-guide"
                onClick={() => setShowHelp(false)}
                aria-label="Close overview"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rules-list">
              <div className="rule-item">
                <div className="rule-head">
                  <strong>1. Select or Automate</strong>
                  <span className="rule-pill">Manual / Auto</span>
                </div>
                <p>
                  Choose any delivery request or click <strong>Follow Best Combined Route</strong>, or enable{' '}
                  <strong>Auto-Dispatch</strong> to let the optimizer route the courier from Depot.
                </p>
              </div>

              <div className="rule-item">
                <div className="rule-head">
                  <strong>2. Dynamic Requests</strong>
                  <span className="rule-pill green">Live Recompute</span>
                </div>
                <p>
                  Click <strong>+ Add Request</strong>, <strong>Fill Sample</strong>, or delete requests anytime—Merge Sort,
                  0/1 Knapsack, and Backtracking update automatically.
                </p>
              </div>

              <div className="rule-item">
                <div className="rule-head">
                  <strong>3. Road Incidents &amp; Map Controls</strong>
                  <span className="rule-pill amber">Floyd-Warshall</span>
                </div>
                <p>
                  Click any road to simulate a <strong>Blockage</strong> or <strong>2× Traffic</strong>, and use the
                  top-right zoom controls or mouse wheel to zoom and pan the 30-node city map.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* System Rules & Calculations Modal */}
      {showRulesModal && (
        <div className="modal-backdrop" onClick={() => setShowRulesModal(false)}>
          <div className="modal-card rules-modal" onClick={(e) => e.stopPropagation()}>
            <div className="rules-modal-header">
              <div className="rules-title-wrap">
                <span className="rules-icon-badge">
                  <Info size={18} />
                </span>
                <h2>System Rules & Calculations</h2>
              </div>
              <button
                className="btn-close-guide"
                onClick={() => setShowRulesModal(false)}
                aria-label="Close rules"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rules-list">
              <div className="rule-item">
                <div className="rule-head">
                  <strong>1. Sample Request Pricing &amp; Value</strong>
                  <span className="rule-pill">10 + 3×time</span>
                </div>
                <ul className="rule-bullets">
                  <li><strong>Reward Formula:</strong> <code>Value = 10 + 3 × travelTime</code> (uses <code>12m</code> fallback if blocked).</li>
                  <li><strong>Deadline Formula:</strong> <code>Deadline = max(8, ceil(1.6 × travelTime))</code>.</li>
                  <li><strong>Score:</strong> Each delivered request adds its <code>reward</code> to <em>Value Delivered</em>.</li>
                </ul>
              </div>

              <div className="rule-item">
                <div className="rule-head">
                  <strong>2. Fleet Window &amp; Deadlines</strong>
                  <span className="rule-pill">75m Cycle</span>
                </div>
                <ul className="rule-bullets">
                  <li><strong>Window Update:</strong> <code>timeLeft = max(0, timeLeft - tripTime)</code> from <code>75m</code>.</li>
                  <li><strong>Deadline Decay:</strong> All pending requests update via <code>deadline = deadline - tripTime</code>.</li>
                  <li><strong>Along-the-Way:</strong> Intermediate nodes passed with <code>arrivalTime ≤ deadline</code> are delivered en route.</li>
                </ul>
              </div>

              <div className="rule-item">
                <div className="rule-head">
                  <strong>3. Battery Drain &amp; Smart Charging</strong>
                  <span className="rule-pill green">+50% ⚡</span>
                </div>
                <ul className="rule-bullets">
                  <li><strong>Drain Formula:</strong> Standard roads drain <code>2% / min</code> (shortcuts: <code>7%</code> for 4m, <code>9%</code> for 5m).</li>
                  <li><strong>Recharge Formula:</strong> Stopping at <code>CHG1–CHG4</code> sets <code>battery = min(100, battery + 50)</code>.</li>
                  <li><strong>Smart Charge Trigger:</strong> Recommends charging when <code>battery ≤ 28%</code>, no tour is feasible, or <code>nextBattery &gt; battery</code>.</li>
                </ul>
              </div>

              <div className="rule-item">
                <div className="rule-head">
                  <strong>4. Traffic, Blockages &amp; Floyd-Warshall</strong>
                  <span className="rule-pill amber">2× Time · 1.5× Battery</span>
                </div>
                <ul className="rule-bullets">
                  <li><strong>Block Road:</strong> Edge removed (<code>cost = ∞</code>); 30-node matrix recomputes live.</li>
                  <li><strong>Traffic (2×):</strong> <code>edgeTime = baseTime × 2</code> and <code>edgeBattery = round(baseBattery × 1.5)</code>.</li>
                  <li><strong>Shortest Path Relaxation:</strong> <code>dist[i][j] = min(dist[i][j], dist[i][k] + dist[k][j])</code> in <code>O(V³)</code>.</li>
                </ul>
              </div>

              <div className="rule-item">
                <div className="rule-head">
                  <strong>5. Optimization Pipeline Formulas</strong>
                  <span className="rule-pill">Merge → Knapsack → Backtrack</span>
                </div>
                <ul className="rule-bullets">
                  <li><strong>Merge Sort (<code>O(n log n)</code>):</strong> Sorts pending requests by ascending <code>deadline</code> (tie-break: higher <code>reward</code>).</li>
                  <li><strong>0/1 Knapsack (<code>O(n · T)</code>):</strong> <code>dp[i][t] = max(dp[i-1][t], dp[i-1][t - cost] + reward)</code> where <code>cost = dist[curr][node]</code> if <code>≤ deadline</code> else <code>∞</code>.</li>
                  <li><strong>Backtracking (7-stop cap):</strong> Sequences Knapsack's subset; prunes if <code>nextTime &gt; deadline</code>, <code>nextTime &gt; timeLeft</code>, or <code>nextBat &gt; battery</code>.</li>
                </ul>
              </div>

              <div className="rule-item">
                <div className="rule-head">
                  <strong>6. On-Time Rate &amp; Missed Deadlines</strong>
                  <span className="rule-pill danger">-15% Missed</span>
                </div>
                <ul className="rule-bullets">
                  <li><strong>Missed Condition:</strong> Triggers if <code>remainingDeadline ≤ 0</code>, passed late, or <code>dist[dest][node] &gt; remainingDeadline</code>.</li>
                  <li><strong>Penalty Formula:</strong> Plays a 2s red animation and updates <code>On-Time Rate = max(0, rate - 15%)</code>.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dispatch Cycle Summary Modal */}
      {isGameOver && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-icon">
              <Trophy size={28} />
            </div>
            <h2>
              {allOrdersCleared
                ? 'Dispatch Cycle Complete'
                : isTimeOut
                ? 'Fleet Window Closed'
                : 'Battery Range Exceeded'}
            </h2>
            <p className="modal-subtitle">
              {allOrdersCleared
                ? 'All delivery requests processed across the 30-node smart city network.'
                : isTimeOut
                ? 'The 75-minute operational fleet window has ended.'
                : 'Remaining battery is insufficient to reach pending requests or a charging station.'}
            </p>

            <div className="modal-stats">
              <div className="modal-stat">
                <span>Value Delivered</span>
                <strong>{score}</strong>
              </div>
              <div className="modal-stat">
                <span>On-Time Rate</span>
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
