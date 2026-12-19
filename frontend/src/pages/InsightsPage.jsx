import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { ALGORITHM_INSIGHTS_SPEC } from '../data/demoData';
import { useGameActions } from '../hooks/useGameActions';

export function InsightsPage() {
  const { analysisStatus, analysisMessage, analysisResult, isDemoMode } =
    useSelector((state) => state.game);
  const { runAnalysis } = useGameActions();

  return (
    <div>
      <header className="gameplay-header">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.6rem' }}>Algorithm Insights</h1>
          <p className="muted" style={{ margin: '0.25rem 0 0 0' }}>
            Transparent view of all four DAA paradigms and the supporting
            Dijkstra shortest-path routine.
          </p>
        </div>

        <div className="controls-bar" style={{ marginTop: 0 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={runAnalysis}
            disabled={analysisStatus === 'loading'}
          >
            {analysisStatus === 'loading'
              ? 'Querying Engine...'
              : 'Request Live Analysis'}
          </button>
          <Link to="/play" className="btn btn-secondary">
            Back to Gameplay
          </Link>
        </div>
      </header>

      <div className="alert alert-info">
        {analysisMessage ||
          (isDemoMode
            ? 'Placeholder mode: C++ CLI engine output is not yet connected. Values below will populate once the C++ JSON adapter is built.'
            : 'Click "Request Live Analysis" to query /api/game/:gameId/analyze.')}
      </div>

      {analysisStatus === 'ready' && analysisResult && (
        <div className="card" style={{ marginBottom: '1rem' }}>
          <h2 className="card-title">Live Engine Response</h2>
          <pre style={{ margin: 0, overflowX: 'auto', fontSize: '0.85rem' }}>
            {JSON.stringify(analysisResult, null, 2)}
          </pre>
        </div>
      )}

      <div className="grid-2">
        {ALGORITHM_INSIGHTS_SPEC.map((algo) => (
          <section key={algo.id} className="card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
                marginBottom: '0.5rem',
              }}
            >
              <span className="badge badge-accepted">{algo.paradigm}</span>
              <span className="badge badge-demo">{algo.statusLabel}</span>
            </div>

            <h2 className="card-title">{algo.title}</h2>
            <p className="muted" style={{ fontSize: '0.88rem', marginTop: 0 }}>
              {algo.role}
            </p>
            <p
              style={{
                fontSize: '0.84rem',
                color: 'var(--accent-cyan)',
                marginBottom: '0.75rem',
              }}
            >
              {algo.complexity}
            </p>

            <div className="stat-list">
              {algo.metrics.map((metric) => (
                <div key={metric.label} className="stat-row">
                  <span className="muted">{metric.label}</span>
                  <span>{metric.value}</span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
