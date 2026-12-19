export function DeliveryBoard({
  deliveries = [],
  nodes = [],
  selectedRequestId,
  onSelectRequest,
  sortedDeliveries = null,
  greedyRequestId = null,
  dpSelectedIds = [],
}) {
  const nodeNameById = new Map(nodes.map((n) => [n.id, n.label]));
  const dpSelectedSet = new Set(dpSelectedIds);

  // Order deliveries by Merge Sort output IDs when live analysis is available.
  let orderedDeliveries = deliveries;
  if (Array.isArray(sortedDeliveries) && sortedDeliveries.length > 0) {
    const byId = new Map(deliveries.map((d) => [d.id, d]));
    const seen = new Set();
    const merged = [];
    for (const sortedItem of sortedDeliveries) {
      const liveItem = byId.get(sortedItem.id);
      if (liveItem && !seen.has(liveItem.id)) {
        merged.push(liveItem);
        seen.add(liveItem.id);
      }
    }
    for (const d of deliveries) {
      if (!seen.has(d.id)) {
        merged.push(d);
      }
    }
    orderedDeliveries = merged;
  }

  const hasSortedOrder =
    Array.isArray(sortedDeliveries) && sortedDeliveries.length > 0;

  return (
    <section className="card" aria-label="Delivery Board">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.5rem',
        }}
      >
        <h2 className="card-title" style={{ margin: 0 }}>
          Delivery Board
        </h2>
        <span className="muted" style={{ fontSize: '0.82rem' }}>
          {hasSortedOrder ? 'Merge-Sorted · ' : ''}
          {orderedDeliveries.length} requests
        </span>
      </div>

      {dpSelectedSet.size > 0 && (
        <p
          className="muted"
          style={{ fontSize: '0.78rem', margin: '0 0 0.6rem 0' }}
        >
          DP Subset marks fixed-cost knapsack candidates (sequence feasibility is
          validated by Backtracking).
        </p>
      )}

      <div className="delivery-list">
        {orderedDeliveries.map((req) => {
          const isSelected = req.id === selectedRequestId;
          const destName = nodeNameById.get(req.destinationNode) || 'Unknown';
          const isGreedyPick =
            req.status === 'pending' && req.id === greedyRequestId;
          const isDpCandidate =
            req.status === 'pending' && dpSelectedSet.has(req.id);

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

              {(isGreedyPick || isDpCandidate) && (
                <div
                  style={{
                    display: 'flex',
                    gap: '0.4rem',
                    flexWrap: 'wrap',
                    marginBottom: '0.45rem',
                  }}
                >
                  {isGreedyPick && (
                    <span className="badge badge-demo">Greedy Pick</span>
                  )}
                  {isDpCandidate && (
                    <span className="badge badge-accepted">DP Subset</span>
                  )}
                </div>
              )}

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
