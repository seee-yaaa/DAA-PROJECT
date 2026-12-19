import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

export function ResultsPage() {
  const { session, isDemoMode } = useSelector((state) => state.game);

  const completed = session.deliveries.filter(
    (d) => d.status === 'completed'
  );
  const missed = session.deliveries.filter((d) => d.status === 'expired');
  const pending = session.deliveries.filter((d) => d.status === 'pending');

  return (
    <div>
      <header className="gameplay-header">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.6rem' }}>Shift Results</h1>
          <p className="muted" style={{ margin: '0.25rem 0 0 0' }}>
            Performance summary for game {session.gameId} ({session.mapId})
          </p>
        </div>

        <div className="controls-bar" style={{ marginTop: 0 }}>
          <Link to="/setup" className="btn btn-primary">
            New Shift
          </Link>
          <Link to="/play" className="btn btn-secondary">
            Return to Map
          </Link>
        </div>
      </header>

      {isDemoMode && (
        <div className="alert alert-info">
          Showing development/demo summary values because no live shift was
          started with the backend API.
        </div>
      )}

      <div className="grid-3" style={{ marginBottom: '1rem' }}>
        <section className="card">
          <h2 className="card-title">Final Score</h2>
          <strong style={{ fontSize: '2rem', color: 'var(--accent-cyan)' }}>
            {session.score}
          </strong>
        </section>

        <section className="card">
          <h2 className="card-title">Deliveries Completed</h2>
          <strong style={{ fontSize: '2rem', color: 'var(--accent-emerald)' }}>
            {completed.length}
          </strong>
        </section>

        <section className="card">
          <h2 className="card-title">Missed / Expired</h2>
          <strong style={{ fontSize: '2rem', color: 'var(--accent-rose)' }}>
            {missed.length}
          </strong>
        </section>
      </div>

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Resource &amp; Decision Summary</h2>
          <div className="stat-list">
            <div className="stat-row">
              <span className="muted">Time Consumed</span>
              <strong>{session.currentTime} min</strong>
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
              <span className="muted">Unclaimed Requests</span>
              <strong>{pending.length}</strong>
            </div>
          </div>
        </section>

        <section className="card">
          <h2 className="card-title">
            Comparison with Algorithm Recommendations
          </h2>
          <div className="stat-list">
            <div className="stat-row">
              <span className="muted">Greedy Baseline Reward</span>
              <span>Pending C++ CLI integration</span>
            </div>
            <div className="stat-row">
              <span className="muted">DP Subset Upper Bound</span>
              <span>Pending C++ CLI integration</span>
            </div>
            <div className="stat-row">
              <span className="muted">Backtracking Feasible Best</span>
              <span>Pending C++ CLI integration</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
