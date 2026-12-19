export function DeliveryBoard({
  deliveries = [],
  nodes = [],
  selectedRequestId,
  onSelectRequest,
}) {
  const nodeNameById = new Map(nodes.map((n) => [n.id, n.label]));

  return (
    <section className="card" aria-label="Delivery Board">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.75rem',
        }}
      >
        <h2 className="card-title" style={{ margin: 0 }}>
          Delivery Board
        </h2>
        <span className="muted" style={{ fontSize: '0.82rem' }}>
          {deliveries.length} requests
        </span>
      </div>

      <div className="delivery-list">
        {deliveries.map((req) => {
          const isSelected = req.id === selectedRequestId;
          const destName = nodeNameById.get(req.destinationNode) || 'Unknown';

          return (
            <div
              key={req.id}
              role="button"
              tabIndex={0}
              className={`delivery-card${isSelected ? ' selected' : ''}`}
              onClick={() => onSelectRequest(req.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectRequest(req.id);
                }
              }}
            >
              <div className="delivery-card-top">
                <strong>
                  Request #{req.id} → Node {req.destinationNode} ({destName})
                </strong>
                <span className={`badge badge-${req.status}`}>
                  {req.status}
                </span>
              </div>

              <div className="delivery-meta">
                <span>Reward: +{req.reward}</span>
                <span>Deadline: t={req.deadline}</span>
                <span>Service: {req.serviceTime} min</span>
                <span>Est. Energy: {req.estimatedEnergy}u</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
