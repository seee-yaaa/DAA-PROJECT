export function CourierStatusPanel({ session, routeInfo }) {
  const currentNodeInfo = session.nodes?.find(
    (n) => n.id === session.currentNode
  );

  const hasLiveRoute = Boolean(routeInfo);
  const routeNodesText = !hasLiveRoute
    ? 'Awaiting C++ CLI analysis'
    : routeInfo.reachable && routeInfo.nodes?.length
      ? routeInfo.nodes.join(' → ')
      : 'No reachable recommended route';

  return (
    <section className="card" aria-label="Courier Status">
      <h2 className="card-title">Courier Status</h2>
      <div className="stat-list">
        <div className="stat-row">
          <span className="muted">Location</span>
          <strong>
            Node {session.currentNode}
            {currentNodeInfo ? ` (${currentNodeInfo.label})` : ''}
          </strong>
        </div>
        <div className="stat-row">
          <span className="muted">Remaining Time</span>
          <strong>{session.remainingTime} min</strong>
        </div>
        <div className="stat-row">
          <span className="muted">Remaining Battery</span>
          <strong>{session.remainingBattery} units</strong>
        </div>
        <div className="stat-row">
          <span className="muted">Elapsed Shift Time</span>
          <strong>{session.currentTime} min</strong>
        </div>
        <div className="stat-row">
          <span className="muted">Active Delivery</span>
          <strong>
            {session.activeRequestId ? `#${session.activeRequestId}` : 'None'}
          </strong>
        </div>
        <div className="stat-row">
          <span className="muted">Storage Mode</span>
          <strong>{session.storage || 'demo'}</strong>
        </div>
      </div>

      <div style={{ marginTop: '1rem' }}>
        <h3 className="card-title" style={{ fontSize: '0.95rem' }}>
          Recommended Route (Dijkstra Policy A)
        </h3>
        <div className="stat-list">
          <div className="stat-row">
            <span className="muted">Path</span>
            <span>{routeNodesText}</span>
          </div>
          <div className="stat-row">
            <span className="muted">Travel Time</span>
            <strong>
              {hasLiveRoute && routeInfo.reachable
                ? `${routeInfo.travelTime} min`
                : '—'}
            </strong>
          </div>
          <div className="stat-row">
            <span className="muted">Route Energy</span>
            <strong>
              {hasLiveRoute && routeInfo.reachable
                ? `${routeInfo.energyCost} units`
                : '—'}
            </strong>
          </div>
        </div>
      </div>
    </section>
  );
}
