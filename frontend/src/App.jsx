import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  Clock,
  Navigation,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  TrafficCone,
  Zap,
} from 'lucide-react';
import CityMap from './components/CityMap';
import { INITIAL_DELIVERIES, NODES, ROADS } from './data/cityMap';
import { findShortestPath } from './utils/pathfinding';

export default function App() {
  const [courierNodeId, setCourierNodeId] = useState(4);
  const [courierPos, setCourierPos] = useState({ x: NODES[4].x, y: NODES[4].y });
  const [courierAngle, setCourierAngle] = useState(0);
  const [targetNodeId, setTargetNodeId] = useState(1);
  const [isMoving, setIsMoving] = useState(false);

  const [timeLeft, setTimeLeft] = useState(60);
  const [battery, setBattery] = useState(100);
  const [score, setScore] = useState(0);

  const [blockedRoads, setBlockedRoads] = useState(() => new Set());
  const [trafficRoads, setTrafficRoads] = useState(() => new Set());
  const [interactionMode, setInteractionMode] = useState('route'); // 'route' | 'block' | 'traffic'

  const [deliveries, setDeliveries] = useState(() =>
    INITIAL_DELIVERIES.map((d) => ({ ...d, status: 'pending' }))
  );

  const animFrameRef = useRef(null);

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

  // Clean up animation frame on unmount
  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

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

    // Default ('route' or 'block'): toggle blocked road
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
    const durationPerSegment = 420; // ms
    const totalDuration = segmentCount * durationPerSegment;
    const startTime = performance.now();

    setIsMoving(true);

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / totalDuration, 1);
      const exactSegment = progress * segmentCount;
      const segIndex = Math.min(Math.floor(exactSegment), segmentCount - 1);
      const segT = exactSegment - segIndex;

      // Smooth ease-in-out per segment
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
        setCourierNodeId(destNode.id);
        setCourierPos({ x: destNode.x, y: destNode.y });
        setTimeLeft((t) => Math.max(0, t - activeRoute.totalTime));
        setBattery((b) => {
          const remaining = Math.max(0, b - activeRoute.totalBattery);
          return destNode.type === 'charger' ? Math.min(100, remaining + 50) : remaining;
        });

        // Complete delivery if one is at destNode
        setDeliveries((prev) =>
          prev.map((d) => {
            if (d.nodeId === destNode.id && d.status === 'pending') {
              setScore((s) => s + d.reward);
              return { ...d, status: 'delivered' };
            }
            return d;
          })
        );

        setIsMoving(false);
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
  };

  const handleReset = () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    setIsMoving(false);
    setCourierNodeId(4);
    setCourierPos({ x: NODES[4].x, y: NODES[4].y });
    setCourierAngle(0);
    setTargetNodeId(1);
    setTimeLeft(60);
    setBattery(100);
    setScore(0);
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
            <p className="subtitle">Smart City Delivery Optimization · City Map</p>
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

        {/* Right: Route Preview & Delivery Queue */}
        <aside className="side-panel">
          <div className="card">
            <div className="card-header">
              <h2>Selected Route</h2>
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

          <div className="card">
            <div className="card-header">
              <h2>Active Deliveries</h2>
              <span className="badge-count">
                {deliveries.filter((d) => d.status === 'pending').length} pending
              </span>
            </div>

            <div className="delivery-list">
              {deliveries.map((d) => {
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
                    className={`delivery-item ${isSelected ? 'selected' : ''} ${
                      d.status === 'delivered' ? 'done' : ''
                    }`}
                    onClick={() => d.status === 'pending' && setTargetNodeId(d.nodeId)}
                    disabled={d.status === 'delivered' || isMoving}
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
                      <span className="status-tag">
                        {d.status === 'delivered' ? 'Delivered' : 'Select'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
