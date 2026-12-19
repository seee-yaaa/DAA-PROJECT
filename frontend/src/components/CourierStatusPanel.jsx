export function CourierStatusPanel({ session, routeInfo }) {
  const currentNodeInfo = session.nodes?.find(
    (n) => n.id === session.currentNode
  );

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
          Route Display
        </h3>
        <div className="stat-row">
          <span className="muted">Shortest Path</span>
          <span>
            {routeInfo?.nodes?.length
              ? routeInfo.nodes.join(' → ')
              : 'Awaiting C++ CLI engine'}
          </span>
        </div>
      </div>
    </section>
  );
}
