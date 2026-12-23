import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Move, ZoomIn, ZoomOut } from 'lucide-react';
import {
  BUILDINGS,
  CANAL_PATH,
  DISTRICT_LABELS,
  LOCAL_STREETS,
  MAP_HEIGHT,
  MAP_WIDTH,
  NODES,
  PALETTE,
  PARKS,
  ROADS,
} from '../data/cityMap';

const StaticCityBackdrop = React.memo(function StaticCityBackdrop() {
  return (
    <>
      {/* Map Ground */}
      <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill={PALETTE.mapBg} rx="16" />

      {/* Subtle Neighborhood Local Streets */}
      <g className="local-streets-layer">
        {LOCAL_STREETS.map((d, i) => (
          <g key={i}>
            <path
              d={d}
              fill="none"
              stroke="#DFE3E6"
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={d}
              fill="none"
              stroke="#EAECEF"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        ))}
      </g>

      {/* Clockwork Canal (Embankment + Shoreline + Water + Ripples) */}
      <g className="water-layer">
        <path d={CANAL_PATH} fill="none" stroke="#DDE7DC" strokeWidth="66" strokeLinecap="round" />
        <path d={CANAL_PATH} fill="none" stroke="#9CC9DB" strokeWidth="52" strokeLinecap="round" />
        <path d={CANAL_PATH} fill="none" stroke={PALETTE.water} strokeWidth="44" strokeLinecap="round" />
        <path
          d={CANAL_PATH}
          fill="none"
          stroke="#DDF1F8"
          strokeWidth="2.5"
          strokeDasharray="16 24"
          strokeLinecap="round"
          className="water-shimmer"
        />
      </g>

      {/* Organic Parks, Trails, Pond & Trees */}
      <g className="parks-layer">
        {PARKS.map((p) => (
          <g key={p.id}>
            <path d={p.path} fill={PALETTE.parks} stroke="#A2C89E" strokeWidth="1.6" />
            {p.trail && (
              <path
                d={p.trail}
                fill="none"
                stroke="#E5E4D5"
                strokeWidth="3.5"
                strokeDasharray="5 4"
                strokeLinecap="round"
              />
            )}
            {p.pond && (
              <ellipse
                cx={p.pond.cx}
                cy={p.pond.cy}
                rx={p.pond.rx}
                ry={p.pond.ry}
                fill={PALETTE.water}
                stroke="#9AC6D7"
                strokeWidth="1.2"
              />
            )}
            {p.trees.map((t, idx) => (
              <g key={idx}>
                <circle cx={t.x + 2} cy={t.y + 2} r={t.r} fill="#96BD91" opacity="0.55" />
                <circle cx={t.x} cy={t.y} r={t.r} fill="#A3CC9E" stroke="#8FB88A" strokeWidth="1" />
              </g>
            ))}
            <text x={p.lx} y={p.ly} textAnchor="middle" className="zone-label">
              {p.label}
            </text>
          </g>
        ))}
      </g>

      {/* Dense City Building Clusters (2.5D architectural footprints) */}
      <g className="buildings-layer">
        {BUILDINGS.map((b, idx) => (
          <g key={idx}>
            <rect x={b.x} y={b.y + 3.5} width={b.w} height={b.h} rx={b.rx} fill="#CFD4DA" />
            <rect
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              rx={b.rx}
              fill={PALETTE.buildings}
              stroke="#D4D8DD"
              strokeWidth="1"
            />
            {b.w > 48 && b.h > 48 && (
              <rect
                x={b.x + 8}
                y={b.y + 8}
                width={b.w - 16}
                height={b.h - 16}
                rx={Math.max(2, b.rx - 2)}
                fill="#ECEEF1"
              />
            )}
          </g>
        ))}
      </g>

      {/* Subtle District Watermark Labels */}
      <g className="district-labels">
        {DISTRICT_LABELS.map((d, i) => (
          <text key={i} x={d.x} y={d.y} textAnchor="middle" className="district-text">
            {d.text}
          </text>
        ))}
      </g>
    </>
  );
});

function CityMap({
  courierPos,
  courierAngle = 0,
  courierNodeId,
  targetNodeId,
  activeRoute,
  blockedRoads,
  trafficRoads,
  deliveries,
  interactionMode,
  onRoadClick,
  onNodeClick,
}) {
  const [hoveredRoadId, setHoveredRoadId] = useState(null);
  const [hoveredNodeId, setHoveredNodeId] = useState(null);
  const [zoomPanEnabled, setZoomPanEnabled] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0, moved: false });
  const shellRef = useRef(null);

  const updateZoom = (nextZoom) => {
    const clamped = Math.min(2.6, Math.max(1, Number(nextZoom.toFixed(2))));
    setZoom(clamped);
    if (clamped === 1) {
      setPan({ x: 0, y: 0 });
    }
  };

  useEffect(() => {
    const el = shellRef.current;
    if (!el || !zoomPanEnabled) return;

    const onNativeWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const step = e.deltaY < 0 ? 0.2 : -0.2;
      setZoom((prev) => {
        const clamped = Math.min(2.6, Math.max(1, Number((prev + step).toFixed(2))));
        if (clamped === 1) setPan({ x: 0, y: 0 });
        return clamped;
      });
    };

    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, [zoomPanEnabled]);

  const handlePointerDown = (e) => {
    if (!zoomPanEnabled || zoom <= 1) return;
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
    setIsPanning(true);
  };

  const handlePointerMove = (e) => {
    if (!zoomPanEnabled || !isPanning) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      panStartRef.current.moved = true;
    }
    const maxOffset = (zoom - 1) * 260;
    setPan({
      x: Math.max(-maxOffset, Math.min(maxOffset, panStartRef.current.panX + dx)),
      y: Math.max(-maxOffset, Math.min(maxOffset, panStartRef.current.panY + dy)),
    });
  };

  const handlePointerUp = () => {
    setIsPanning(false);
  };

  const nodeMap = useMemo(() => {
    const m = new Map();
    NODES.forEach((n) => m.set(n.id, n));
    return m;
  }, []);

  const deliveryByNode = useMemo(() => {
    const m = new Map();
    deliveries.forEach((d) => {
      if (d.status === 'pending') m.set(d.nodeId, d);
    });
    return m;
  }, [deliveries]);

  const expiringByNode = useMemo(() => {
    const m = new Map();
    deliveries.forEach((d) => {
      if (d.status === 'expiring') m.set(d.nodeId, d);
    });
    return m;
  }, [deliveries]);

  const deliveringByNode = useMemo(() => {
    const m = new Map();
    deliveries.forEach((d) => {
      if (d.status === 'delivering') m.set(d.nodeId, d);
    });
    return m;
  }, [deliveries]);

  const activeRoadSet = useMemo(
    () => new Set(activeRoute?.roadIds || []),
    [activeRoute]
  );

  return (
    <div
      ref={shellRef}
      className={`map-canvas-shell ${zoomPanEnabled ? 'zoom-active' : ''} ${zoomPanEnabled && zoom > 1 ? 'zoomed' : ''} ${isPanning ? 'panning' : ''}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Floating Zoom & Pan Toggle + Controls */}
      <div className="map-zoom-controls" onPointerDown={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={`zoom-toggle-btn ${zoomPanEnabled ? 'active' : ''}`}
          onClick={() => {
            setZoomPanEnabled((prev) => {
              if (prev) setIsPanning(false);
              return !prev;
            });
          }}
          title={zoomPanEnabled ? 'Disable Zoom & Pan' : 'Enable Zoom & Pan'}
          aria-pressed={zoomPanEnabled}
        >
          <Move size={13} />
          <span>Zoom / Pan</span>
        </button>

        {zoomPanEnabled && (
          <>
            <button
              type="button"
              className="zoom-btn"
              onClick={() => updateZoom(zoom - 0.25)}
              disabled={zoom <= 1}
              title="Zoom Out"
              aria-label="Zoom Out"
            >
              <ZoomOut size={14} />
            </button>
            <span className="zoom-readout">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className="zoom-btn"
              onClick={() => updateZoom(zoom + 0.25)}
              disabled={zoom >= 2.6}
              title="Zoom In"
              aria-label="Zoom In"
            >
              <ZoomIn size={14} />
            </button>
          </>
        )}

        {zoom > 1 && (
          <button
            type="button"
            className="zoom-btn"
            onClick={() => updateZoom(1)}
            title="Reset Zoom"
            aria-label="Reset Zoom"
          >
            <Maximize2 size={13} />
          </button>
        )}
      </div>

      <div
        className="map-zoom-viewport"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
        onClickCapture={(e) => {
          if (panStartRef.current.moved) {
            e.stopPropagation();
            panStartRef.current.moved = false;
          }
        }}
      >
        <svg
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          className="city-svg"
          role="img"
          aria-label="Clockwork Courier Smart City Map"
        >
        <defs>
          <filter id="soft-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#263238" floodOpacity="0.12" />
          </filter>
          <filter id="route-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor={PALETTE.primary} floodOpacity="0.35" />
          </filter>
        </defs>

        {/* Memoized Static City Ground, Streets, Canal, Parks, Buildings & Labels */}
        <StaticCityBackdrop />

        {/* Arterial Roads Layer */}
        <g className="roads-layer">
          {ROADS.map((road) => {
            const from = nodeMap.get(road.from);
            const to = nodeMap.get(road.to);
            const isBlocked = blockedRoads.has(road.id);
            const isTraffic = trafficRoads.has(road.id);
            const isActive = activeRoadSet.has(road.id);
            const isHovered = hoveredRoadId === road.id;

            const mx = (from.x + to.x) / 2;
            const my = (from.y + to.y) / 2;
            const displayTime = isBlocked ? '✕' : isTraffic ? `${road.time * 2}m` : `${road.time}m`;

            return (
              <g
                key={road.id}
                className="road-group"
                onMouseEnter={() => setHoveredRoadId(road.id)}
                onMouseLeave={() => setHoveredRoadId(null)}
                onClick={() => onRoadClick(road.id)}
                style={{ cursor: 'pointer' }}
              >
                {/* Bridge Deck Shadow & Railings */}
                {road.bridge && (
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke="#8F9AA3"
                    strokeWidth="22"
                    strokeLinecap="round"
                    opacity="0.55"
                  />
                )}

                {/* Road Border / Curb */}
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={isHovered ? PALETTE.primary : PALETTE.roadBorders}
                  strokeWidth={isHovered ? 19 : 17}
                  strokeLinecap="round"
                  className="road-transition"
                />

                {/* Road Asphalt Surface */}
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={
                    isBlocked
                      ? '#FEE2E2'
                      : isTraffic
                      ? '#FEF3C7'
                      : PALETTE.roads
                  }
                  strokeWidth="13"
                  strokeLinecap="round"
                  className="road-transition"
                />

                {/* Realistic Center Lane Markings */}
                {!isBlocked && !isActive && !isTraffic && (
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke={road.shortcut ? '#93C5FD' : '#FFFFFF'}
                    strokeWidth={road.shortcut ? '2' : '1.2'}
                    strokeDasharray={road.shortcut ? '4 6' : '6 8'}
                    opacity={road.shortcut ? '0.9' : '0.65'}
                  />
                )}

                {/* Blocked Road Indicator */}
                {isBlocked && (
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke="#EF4444"
                    strokeWidth="4"
                    strokeDasharray="6 8"
                    strokeLinecap="round"
                  />
                )}

                {/* Traffic Congestion Flow */}
                {!isBlocked && isTraffic && (
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke="#F59E0B"
                    strokeWidth="4"
                    strokeDasharray="8 8"
                    strokeLinecap="round"
                    className="traffic-flow"
                  />
                )}

                {/* Active Route Glow & Flow */}
                {!isBlocked && isActive && (
                  <g>
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={PALETTE.primary}
                      strokeWidth="10"
                      strokeLinecap="round"
                      opacity="0.25"
                    />
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={PALETTE.primary}
                      strokeWidth="4.5"
                      strokeDasharray="10 8"
                      strokeLinecap="round"
                      className="route-flow"
                    />
                  </g>
                )}

                {/* Wide Touch Hitbox */}
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke="transparent"
                  strokeWidth="28"
                  strokeLinecap="round"
                />

                {/* Edge Cost Pill */}
                <g
                  transform={`translate(${mx}, ${my})`}
                  className={`cost-pill ${isHovered || isBlocked || isTraffic || isActive ? 'visible' : ''}`}
                >
                  <rect
                    x="-15"
                    y="-10"
                    width="30"
                    height="20"
                    rx="10"
                    fill={
                      isBlocked
                        ? '#EF4444'
                        : isTraffic
                        ? '#F59E0B'
                        : isActive
                        ? PALETTE.primary
                        : '#FFFFFF'
                    }
                    stroke={
                      isBlocked
                        ? '#DC2626'
                        : isTraffic
                        ? '#D97706'
                        : isActive
                        ? '#2563EB'
                        : PALETTE.roadBorders
                    }
                    strokeWidth="1.2"
                  />
                  <text
                    y="3.5"
                    textAnchor="middle"
                    className="cost-pill-text"
                    fill={isBlocked || isTraffic || isActive ? '#FFFFFF' : PALETTE.text}
                  >
                    {displayTime}
                  </text>
                </g>
              </g>
            );
          })}
        </g>

        {/* Paved Intersection Plazas & Markers */}
        <g className="nodes-layer">
          {NODES.map((node) => {
            const delivery = deliveryByNode.get(node.id);
            const expiring = expiringByNode.get(node.id);
            const delivering = deliveringByNode.get(node.id);
            const isCurrent = courierNodeId === node.id;
            const isTarget = targetNodeId === node.id;
            const isHovered = hoveredNodeId === node.id;
            const isCharger = node.type === 'charger';
            const isDepot = node.type === 'depot';

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                onMouseEnter={() => setHoveredNodeId(node.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                onClick={() => onNodeClick(node.id)}
                style={{ cursor: 'pointer' }}
              >
                {/* Paved Roundabout Apron */}
                <circle
                  r={isDepot || isCharger ? 17 : 13}
                  fill={PALETTE.roads}
                  stroke={PALETTE.roadBorders}
                  strokeWidth="1.8"
                />

                {/* Pulsing delivery radar */}
                {delivery && (
                  <circle
                    r="24"
                    fill={PALETTE.delivery}
                    opacity="0.22"
                    className="delivery-pulse"
                  />
                )}

                {/* Expiring / Missed SLA Shockwave Ring */}
                {expiring && (
                  <circle
                    r="26"
                    fill="none"
                    stroke="#EF4444"
                    strokeWidth="3"
                    className="expire-pulse"
                  />
                )}

                {/* Delivered Green Shockwave Ring */}
                {delivering && (
                  <circle
                    r="26"
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="3"
                    className="deliver-pulse"
                  />
                )}

                {/* Target selection ring */}
                {isTarget && (
                  <circle
                    r="21"
                    fill="none"
                    stroke={PALETTE.primary}
                    strokeWidth="2.4"
                    strokeDasharray="4 3"
                    className="spin-slow"
                  />
                )}

                {/* Inner Junction / Landmark Badge */}
                <circle
                  r={isDepot || isCharger ? 12 : 9}
                  fill="#FFFFFF"
                  stroke={
                    delivery
                      ? PALETTE.delivery
                      : isCurrent || isTarget
                      ? PALETTE.primary
                      : isCharger
                      ? '#10B981'
                      : '#94A3B8'
                  }
                  strokeWidth={isHovered || isTarget || delivery ? 2.5 : 1.8}
                />

                {isDepot ? (
                  <rect x="-4.5" y="-4.5" width="9" height="9" rx="2" fill={PALETTE.primary} />
                ) : isCharger ? (
                  <text y="4" textAnchor="middle" fontSize="11" fontWeight="700" fill="#10B981">
                    ⚡
                  </text>
                ) : delivery ? (
                  <circle r="4.5" fill={PALETTE.delivery} />
                ) : (
                  <circle r="3" fill={isTarget ? PALETTE.primary : '#94A3B8'} />
                )}

                {/* Street Sign Label */}
                <g transform="translate(0, 26)">
                  <rect
                    x="-40"
                    y="-9"
                    width="80"
                    height="17"
                    rx="5"
                    fill="#FFFFFF"
                    opacity="0.94"
                    stroke="#DCE1E5"
                    strokeWidth="1"
                  />
                  <text y="3" textAnchor="middle" className="node-label">
                    {node.name}
                  </text>
                </g>

                {/* Realistic Map Teardrop Pin for Delivery */}
                {delivery && (
                  <g transform="translate(0, -18)" filter="url(#soft-shadow)">
                    <path
                      d="M 0 0 C -8 -10 -14 -16 -14 -24 A 14 14 0 1 1 14 -24 C 14 -16 8 -10 0 0 Z"
                      fill={PALETTE.delivery}
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                    />
                    <text y="-20" textAnchor="middle" className="delivery-tag-text">
                      {delivery.id}
                    </text>
                    <g transform="translate(0, -44)">
                      <rect x="-30" y="-9" width="60" height="17" rx="8.5" fill="#263238" />
                      <text y="3" textAnchor="middle" className="delivery-pts-text">
                        +{delivery.reward} points
                      </text>
                    </g>
                  </g>
                )}

                {/* Animated Expiring Pin (2-second shake & fade) */}
                {expiring && (
                  <g transform="translate(0, -18)" className="expiring-pin">
                    <path
                      d="M 0 0 C -8 -10 -14 -16 -14 -24 A 14 14 0 1 1 14 -24 C 14 -16 8 -10 0 0 Z"
                      fill="#EF4444"
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                    />
                    <text y="-20" textAnchor="middle" className="delivery-tag-text">
                      ✕
                    </text>
                    <g transform="translate(0, -44)">
                      <rect x="-32" y="-9" width="64" height="17" rx="8.5" fill="#DC2626" />
                      <text y="3" textAnchor="middle" className="delivery-pts-text">
                        {expiring.id} · MISSED
                      </text>
                    </g>
                  </g>
                )}

                {/* Animated Delivered Pin (2-second green celebrate & fade) */}
                {delivering && (
                  <g transform="translate(0, -18)" className="delivering-pin">
                    <path
                      d="M 0 0 C -8 -10 -14 -16 -14 -24 A 14 14 0 1 1 14 -24 C 14 -16 8 -10 0 0 Z"
                      fill="#10B981"
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                    />
                    <text y="-20" textAnchor="middle" className="delivery-tag-text">
                      ✓
                    </text>
                    <g transform="translate(0, -44)">
                      <rect x="-38" y="-9" width="76" height="17" rx="8.5" fill="#059669" />
                      <text y="3" textAnchor="middle" className="delivery-pts-text">
                        {delivering.id} · +{delivering.reward}
                      </text>
                    </g>
                  </g>
                )}
              </g>
            );
          })}
        </g>

        {/* Directional EV Courier Marker */}
        <g
          transform={`translate(${courierPos.x}, ${courierPos.y}) rotate(${courierAngle})`}
          className="courier-token"
          filter="url(#soft-shadow)"
        >
          <circle r="17" fill={PALETTE.primary} opacity="0.18" className="courier-halo" />
          <circle r="12" fill={PALETTE.primary} stroke="#FFFFFF" strokeWidth="2.5" />
          {/* Directional Navigation Arrow */}
          <path d="M 6 0 L -4 -5 L -2 0 L -4 5 Z" fill="#FFFFFF" />
        </g>
        </svg>
      </div>

      {/* Floating Legend / Mode Hint */}
      <div className="map-floating-hint">
        <span className="hint-dot" style={{ background: PALETTE.primary }} />
        <span>
          {interactionMode === 'route' && 'Tap any intersection to preview route · Tap a road to block it'}
          {interactionMode === 'block' && 'Block Mode: Tap any road to block / unblock it'}
          {interactionMode === 'traffic' && 'Traffic Mode: Tap any road to toggle 2× congestion'}
        </span>
      </div>
    </div>
  );
}

export default React.memo(CityMap);
