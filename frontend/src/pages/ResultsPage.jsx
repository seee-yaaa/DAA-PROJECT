import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { useGameActions } from '../hooks/useGameActions';

function formatIds(ids, separator = ', ') {
  if (!Array.isArray(ids) || ids.length === 0) {
    return 'None';
  }
  return ids.map((id) => `#${id}`).join(separator);
}

export function ResultsPage() {
  const { session, isDemoMode, baselineAnalysis } = useSelector(
    (state) => state.game
  );
  const { fetchResults } = useGameActions();

  const [resultsState, setResultsState] = useState({
    status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
    data: null,
    error: null,
  });

  const loadResults = useCallback(
    async (gameId, isCancelledRef) => {
      setResultsState({ status: 'loading', data: null, error: null });
      try {
        const data = await fetchResults(gameId);
        if (isCancelledRef?.current || data.gameId !== gameId) {
          return;
        }
        setResultsState({ status: 'ready', data, error: null });
      } catch (err) {
        if (isCancelledRef?.current) {
          return;
        }
        setResultsState({
          status: 'error',
          data: null,
          error: err.message || 'Failed to load shift results.',
        });
      }
    },
    [fetchResults]
  );

  useEffect(() => {
    if (isDemoMode || !session?.gameId) {
      setResultsState({ status: 'idle', data: null, error: null });
      return undefined;
    }

    const cancelledRef = { current: false };
    loadResults(session.gameId, cancelledRef);
    return () => {
      cancelledRef.current = true;
    };
  }, [isDemoMode, loadResults, session?.gameId]);

  const liveData =
    !isDemoMode && resultsState.status === 'ready' ? resultsState.data : null;

  const deliveries = liveData
    ? liveData.deliveries
    : isDemoMode
      ? session.deliveries
      : [];
  const completedCount = liveData
    ? liveData.completedCount
    : deliveries.filter((d) => d.status === 'completed').length;
  const expiredCount = liveData
    ? liveData.expiredCount
    : deliveries.filter((d) => d.status === 'expired').length;
  const pendingCount = liveData
    ? liveData.pendingCount
    : deliveries.filter((d) => d.status === 'pending').length;

  const score = liveData ? liveData.score : isDemoMode ? session.score : null;
  const shiftStatus = liveData
    ? liveData.status
    : isDemoMode
      ? session.status
      : null;
  const elapsedTime = liveData
    ? liveData.elapsedTime
    : isDemoMode
      ? session.currentTime
      : null;
  const remainingTime = liveData
    ? liveData.remainingTime
    : isDemoMode
      ? session.remainingTime
      : null;
  const remainingBattery = liveData
    ? liveData.remainingBattery
    : isDemoMode
      ? session.remainingBattery
      : null;
  const currentNode = liveData
    ? liveData.currentNode
    : isDemoMode
      ? session.currentNode
      : null;

  const baselineGreedy = baselineAnalysis?.greedyRecommendation ?? null;
  const baselineDp = baselineAnalysis?.dynamicProgramming ?? null;
  const baselineBt = baselineAnalysis?.backtracking ?? null;

  return (
    <div>
      <header className="gameplay-header">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.6rem' }}>Shift Results</h1>
          <p className="muted" style={{ margin: '0.25rem 0 0 0' }}>
            Performance summary for game {session.gameId} ({session.mapId})
            {shiftStatus ? ` · Status: ${shiftStatus}` : ''}
          </p>
        </div>

        <div className="controls-bar" style={{ marginTop: 0 }}>
          {!isDemoMode && resultsState.status === 'error' && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => loadResults(session.gameId, { current: false })}
            >
              Retry Results
            </button>
          )}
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

      {!isDemoMode && resultsState.status === 'loading' && (
        <div className="alert alert-info">
          Loading authoritative shift results from backend...
        </div>
      )}

      {!isDemoMode && resultsState.status === 'error' && (
        <div className="alert alert-error">{resultsState.error}</div>
      )}

      <div className="grid-3" style={{ marginBottom: '1rem' }}>
        <section className="card">
          <h2 className="card-title">Final Score</h2>
          <strong style={{ fontSize: '2rem', color: 'var(--accent-cyan)' }}>
            {score ?? '—'}
          </strong>
        </section>

        <section className="card">
          <h2 className="card-title">Deliveries Completed</h2>
          <strong style={{ fontSize: '2rem', color: 'var(--accent-emerald)' }}>
            {liveData || isDemoMode ? completedCount : '—'}
          </strong>
        </section>

        <section className="card">
          <h2 className="card-title">Expired / Pending</h2>
          <strong style={{ fontSize: '2rem', color: 'var(--accent-rose)' }}>
            {liveData || isDemoMode
              ? `${expiredCount} / ${pendingCount}`
              : '—'}
          </strong>
        </section>
      </div>

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Resource &amp; Status Summary</h2>
          <div className="stat-list">
            <div className="stat-row">
              <span className="muted">Shift Status</span>
              <strong>{shiftStatus ?? '—'}</strong>
            </div>
            <div className="stat-row">
              <span className="muted">Current Node</span>
              <strong>
                {currentNode !== null && currentNode !== undefined
                  ? `Node ${currentNode}`
                  : '—'}
              </strong>
            </div>
            <div className="stat-row">
              <span className="muted">Elapsed Time</span>
              <strong>
                {elapsedTime !== null ? `${elapsedTime} min` : '—'}
              </strong>
            </div>
            <div className="stat-row">
              <span className="muted">Remaining Time</span>
              <strong>
                {remainingTime !== null ? `${remainingTime} min` : '—'}
              </strong>
            </div>
            <div className="stat-row">
              <span className="muted">Remaining Battery</span>
              <strong>
                {remainingBattery !== null ? `${remainingBattery} units` : '—'}
              </strong>
            </div>
          </div>
        </section>

        <section className="card">
          <h2 className="card-title">
            Comparison with Shift-Start Baseline
          </h2>

          {!baselineAnalysis ? (
            <div className="alert alert-info" style={{ marginBottom: 0 }}>
              Baseline comparison unavailable. The original shift-start analysis
              was not saved for this session.
            </div>
          ) : (
            <div className="stat-list">
              <div className="stat-row">
                <span className="muted">
                  Shift-Start Greedy Pick (Single-Step)
                </span>
                <strong>
                  {baselineGreedy?.hasRecommendation
                    ? `Req #${baselineGreedy.requestId} (score ${baselineGreedy.priorityScore.toFixed(3)})`
                    : 'No recommendation'}
                </strong>
              </div>
              <div className="stat-row">
                <span className="muted">
                  DP Candidate Subset Upper Bound (Fixed-Cost, not route-validated)
                </span>
                <strong>
                  {baselineDp
                    ? `Reward ${baselineDp.maximumReward} (${formatIds(baselineDp.selectedRequestIds)}; ${baselineDp.estimatedTime}m / ${baselineDp.estimatedEnergy}u)`
                    : '—'}
                </strong>
              </div>
              <div className="stat-row">
                <span className="muted">
                  Backtracking Feasible Sequence Best (Route-Validated)
                </span>
                <strong>
                  {baselineBt
                    ? baselineBt.feasible
                      ? `Reward ${baselineBt.bestReward} (${formatIds(baselineBt.sequence, ' → ')}; full set: ${baselineBt.fullSetFeasible ? 'Yes' : 'No'}; ${baselineBt.totalTimeUsed}m / ${baselineBt.totalEnergyUsed}u)`
                      : 'No feasible sequence'
                    : '—'}
                </strong>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="card" style={{ marginTop: '1rem' }}>
        <h2 className="card-title">Delivery History</h2>
        {deliveries.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No delivery records available.
          </p>
        ) : (
          <div className="stat-list">
            {deliveries.map((d) => (
              <div key={d.id} className="stat-row">
                <span>
                  <strong>Request #{d.id}</strong> → Node {d.destinationNode} (Reward{' '}
                  {d.reward}, Deadline t={d.deadline})
                </span>
                <span className={`badge badge-${d.status}`}>{d.status}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
