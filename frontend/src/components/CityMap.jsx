function edgeKey(a, b) {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function CityMap({
  nodes = [],
  roads = [],
  currentNode = 0,
  selectedDestination = null,
  activeDestination = null,
  routeNodes = [],
  onToggleRoad,
  isDemoMode = true,
}) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const routeEdgeKeys = new Set();
  for (let i = 0; i + 1 < routeNodes.length; i += 1) {
    routeEdgeKeys.add(edgeKey(routeNodes[i], routeNodes[i + 1]));
  }

  return (
    <section className="card" aria-label="City Road Network">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.75rem',
        }}
      >
        <h2 className="card-title" style={{ margin: 0 }}>
          Chronopolis City Map
        </h2>
        <span className="muted" style={{ fontSize: '0.82rem' }}>
          {nodes.length} intersections · {roads.length} roads
        </span>
      </div>

      <svg
        viewBox="0 0 780 380"
        className="map-svg"
        role="img"
        aria-label="2D graph of Chronopolis intersections and roads"
      >
        {roads.map((road) => {
          const fromNode = nodeMap.get(road.from);
          const toNode = nodeMap.get(road.to);
          if (!fromNode || !toNode) return null;

          const midX = (fromNode.x + toNode.x) / 2;
          const midY = (fromNode.y + toNode.y) / 2;
          const isRouteEdge =
            road.open && routeEdgeKeys.has(edgeKey(road.from, road.to));

          return (
            <g
              key={`${road.from}-${road.to}`}
              onClick={() => !isDemoMode && onToggleRoad && onToggleRoad(road)}
              style={{ cursor: isDemoMode ? 'default' : 'pointer' }}
            >
              <line
                x1={fromNode.x}
                y1={fromNode.y}
                x2={toNode.x}
                y2={toNode.y}
                stroke={
                  !road.open
                    ? '#f43f5e'
                    : isRouteEdge
                      ? '#38bdf8'
                      : '#334155'
                }
                strokeWidth={!road.open ? 3 : isRouteEdge ? 6 : 4}
                strokeDasharray={road.open ? undefined : '6 5'}
              />
              <rect
                x={midX - 24}
                y={midY - 11}
                width="48"
                height="20"
                rx="4"
                fill="#0b1020"
                stroke={
                  !road.open
                    ? '#f43f5e'
                    : isRouteEdge
                      ? '#38bdf8'
                      : '#2b3a67'
                }
                strokeWidth="1"
              />
              <text
                x={midX}
                y={midY + 3}
                textAnchor="middle"
                fill={
                  !road.open
                    ? '#fda4af'
                    : isRouteEdge
                      ? '#38bdf8'
                      : '#cbd5e1'
                }
                fontSize="10"
              >
                {road.open ? `${road.travelTime}m/${road.energyCost}e` : 'BLOCKED'}
              </text>
            </g>
          );
        })}

        {nodes.map((node) => {
          const isCourierHere = node.id === currentNode;
          const isActiveTarget = node.id === activeDestination;
          const isSelectedTarget = node.id === selectedDestination;

          let fillColor = '#1e293b';
          let strokeColor = '#64748b';
          if (isCourierHere) {
            fillColor = '#0284c7';
            strokeColor = '#38bdf8';
          } else if (isActiveTarget) {
            fillColor = '#059669';
            strokeColor = '#34d399';
          } else if (isSelectedTarget) {
            fillColor = '#b45309';
            strokeColor = '#f59e0b';
          }

          return (
            <g key={node.id}>
              <circle
                cx={node.x}
                cy={node.y}
                r={isCourierHere ? 20 : 16}
                fill={fillColor}
                stroke={strokeColor}
                strokeWidth="3"
              />
              <text
                x={node.x}
                y={node.y + 4}
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="12"
                fontWeight="700"
              >
                {node.id}
              </text>
              <text
                x={node.x}
                y={node.y + 32}
                textAnchor="middle"
                fill="#cbd5e1"
                fontSize="11"
              >
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="map-legend">
        <span className="legend-item">
          <span className="legend-swatch" style={{ backgroundColor: '#38bdf8' }} />
          Courier / Recommended Route
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ backgroundColor: '#10b981' }} />
          Active Delivery Target
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ backgroundColor: '#f59e0b' }} />
          Selected Preview Target
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ backgroundColor: '#f43f5e' }} />
          Blocked Road {isDemoMode ? '' : '(click road to toggle)'}
        </span>
      </div>
    </section>
  );
}
