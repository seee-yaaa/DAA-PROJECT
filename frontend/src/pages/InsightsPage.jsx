import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { useGameActions } from '../hooks/useGameActions';

function formatMetric(value, suffix = '') {
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  return suffix ? `${value}${suffix}` : String(value);
}

function formatBool(value) {
  if (typeof value !== 'boolean') {
    return '—';
  }
  return value ? 'Yes' : 'No';
}

function formatIdSequence(ids, separator = ', ') {
  if (!Array.isArray(ids) || ids.length === 0) {
    return 'None';
  }
  return ids.map((id) => `#${id}`).join(separator);
}

export function InsightsPage() {
  const { analysisStatus, analysisMessage, analysisResult, isDemoMode } =
    useSelector((state) => state.game);
  const { runAnalysis } = useGameActions();

  const hasLiveAnalysis =
    !isDemoMode && analysisStatus === 'ready' && Boolean(analysisResult);

  const ms = hasLiveAnalysis ? analysisResult.mergeSort : null;
  const sortedList = hasLiveAnalysis ? analysisResult.sortedDeliveries : null;
  const greedy = hasLiveAnalysis ? analysisResult.greedyRecommendation : null;
  const dp = hasLiveAnalysis ? analysisResult.dynamicProgramming : null;
  const bt = hasLiveAnalysis ? analysisResult.backtracking : null;
  const route = hasLiveAnalysis ? analysisResult.route : null;

  return (
    <div>
      <header className="gameplay-header">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.6rem' }}>Algorithm Insights</h1>
          <p className="muted" style={{ margin: '0.25rem 0 0 0' }}>
            Live evaluation of all four DAA paradigms and the supporting
            Dijkstra shortest-path routine.
          </p>
        </div>

        <div className="controls-bar" style={{ marginTop: 0 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={runAnalysis}
            disabled={analysisStatus === 'loading' || isDemoMode}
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

      {analysisStatus === 'loading' && (
        <div className="alert alert-info">
          Running C++ algorithm engine analysis for the active shift...
        </div>
      )}

      {analysisStatus !== 'loading' && !hasLiveAnalysis && (
        <div
          className={`alert ${
            analysisStatus === 'error' ? 'alert-error' : 'alert-info'
          }`}
        >
          {isDemoMode
            ? 'Demo preview mode: live C++ algorithm analysis is unavailable until you start a shift from Game Setup with the backend running.'
            : analysisMessage ||
              'No live analysis loaded yet. Click "Request Live Analysis" or return to Gameplay to trigger an update.'}
        </div>
      )}

      <div className="grid-2">
        {/* 1. Merge Sort */}
        <section className="card">
          <div className="delivery-card-top">
            <span className="badge badge-accepted">Divide and Conquer</span>
            <span className="badge badge-demo">
              {hasLiveAnalysis ? 'Live Engine' : 'Unavailable'}
            </span>
          </div>
          <h2 className="card-title">Merge Sort — Dispatch Ordering</h2>
          <p className="muted" style={{ fontSize: '0.88rem', marginTop: 0 }}>
            Merge Sort organizes delivery requests deterministically by
            deadline, reward, and ID. It does not optimize delivery selection.
          </p>
          <div className="stat-list">
            <div className="stat-row">
              <span className="muted">Delivery Requests</span>
              <strong>{formatMetric(ms?.batchSize)}</strong>
            </div>
            <div className="stat-row">
              <span className="muted">Sorting Comparisons</span>
              <strong>{formatMetric(ms?.comparisons)}</strong>
            </div>
            <div className="stat-row">
              <span className="muted">Merge Operations</span>
              <strong>{formatMetric(ms?.mergeOperations)}</strong>
            </div>
            <div className="stat-row">
              <span className="muted">Sorted Order</span>
              <span>
                {Array.isArray(sortedList)
                  ? formatIdSequence(
                      sortedList.map((d) => d.id),
                      ' → '
                    )
                  : '—'}
              </span>
            </div>
          </div>
        </section>

        {/* 2. Greedy */}
        <section className="card">
          <div className="delivery-card-top">
            <span className="badge badge-accepted">Greedy Heuristic</span>
            <span className="badge badge-demo">
              {hasLiveAnalysis ? 'Live Engine' : 'Unavailable'}
            </span>
          </div>
          <h2 className="card-title">Greedy — Next Delivery Pick</h2>
          <p className="muted" style={{ fontSize: '0.88rem', marginTop: 0 }}>
            Greedy selects a locally attractive feasible next delivery, not a
            globally optimal sequence.
          </p>
          <div className="stat-list">
            <div className="stat-row">
              <span className="muted">Recommendation Exists</span>
              <strong>{formatBool(greedy?.hasRecommendation)}</strong>
            </div>
            <div className="stat-row">
              <span className="muted">Recommended Request</span>
              <strong>
                {greedy?.hasRecommendation
                  ? `#${greedy.requestId}`
                  : hasLiveAnalysis
                    ? 'None'
                    : '—'}
              </strong>
            </div>
            <div className="stat-row">
              <span className="muted">Priority Score</span>
              <strong>
                {typeof greedy?.priorityScore === 'number' &&
                greedy?.hasRecommendation
                  ? greedy.priorityScore.toFixed(3)
                  : '—'}
              </strong>
            </div>
            <div className="stat-row">
              <span className="muted">Est. Travel / Total Time</span>
              <strong>
                {greedy?.hasRecommendation
                  ? `${greedy.estimatedTravelTime} min / ${greedy.estimatedTotalTime} min`
                  : '—'}
              </strong>
            </div>
            <div className="stat-row">
              <span className="muted">Estimated Energy</span>
              <strong>
                {greedy?.hasRecommendation
                  ? `${greedy.estimatedEnergy} units`
                  : '—'}
              </strong>
            </div>
            <div className="stat-row">
              <span className="muted">Feasible / Inspected</span>
              <strong>
                {greedy
                  ? `${greedy.feasibleCount} / ${greedy.inspectedCount}`
                  : '—'}
              </strong>
            </div>
            <div className="stat-row">
              <span className="muted">Reasoning</span>
              <span style={{ textAlign: 'right', maxWidth: '65%' }}>
                {greedy?.reason || '—'}
              </span>
            </div>
          </div>
        </section>

        {/* 3. Dynamic Programming */}
        <section className="card">
          <div className="delivery-card-top">
            <span className="badge badge-accepted">Dynamic Programming</span>
            <span className="badge badge-demo">Fixed-Cost Candidate Subset</span>
          </div>
          <h2 className="card-title">2-Resource 0/1 Knapsack</h2>
          <p className="muted" style={{ fontSize: '0.88rem', marginTop: 0 }}>
            The DP result optimizes a simplified fixed-cost candidate subset. It
            does not guarantee that the selected deliveries form a
            route-feasible sequence.
          </p>
          <div className="stat-list">
            <div className="stat-row">
              <span className="muted">Maximum Reward</span>
              <strong>{formatMetric(dp?.maximumReward)}</strong>
            </div>
            <div className="stat-row">
              <span className="muted">Selected Request IDs</span>
              <span>
                {dp ? formatIdSequence(dp.selectedRequestIds) : '—'}
              </span>
            </div>
            <div className="stat-row">
              <span className="muted">Estimated Time / Energy</span>
              <strong>
                {dp
                  ? `${dp.estimatedTime} min / ${dp.estimatedEnergy} units`
                  : '—'}
              </strong>
            </div>
            <div className="stat-row">
              <span className="muted">Eligible Candidates</span>
              <strong>{formatMetric(dp?.eligibleCount)}</strong>
            </div>
            <div className="stat-row">
              <span className="muted">States Evaluated</span>
              <strong>{formatMetric(dp?.statesEvaluated)}</strong>
            </div>
            <div className="stat-row">
              <span className="muted">Engine Note</span>
              <span style={{ textAlign: 'right', maxWidth: '65%' }}>
                {dp?.note || '—'}
              </span>
            </div>
          </div>
        </section>

        {/* 4. Backtracking */}
        <section className="card">
          <div className="delivery-card-top">
            <span className="badge badge-accepted">Backtracking</span>
            <span className="badge badge-demo">
              {hasLiveAnalysis ? 'Live Engine' : 'Unavailable'}
            </span>
          </div>
          <h2 className="card-title">Feasible Delivery Sequence Search</h2>
          <p className="muted" style={{ fontSize: '0.88rem', marginTop: 0 }}>
            Backtracking validates delivery sequences against actual route
            travel time, service times, deadlines, shift limits and battery
            constraints.
          </p>
          <div className="stat-list">
            <div className="stat-row">
              <span className="muted">Input Valid / Feasible</span>
              <strong>
                {bt
                  ? `${formatBool(bt.validInput)} / ${formatBool(bt.feasible)}`
                  : '—'}
              </strong>
            </div>
            <div className="stat-row">
              <span className="muted">Full Candidate Set Feasible</span>
              <strong>{formatBool(bt?.fullSetFeasible)}</strong>
            </div>
            <div className="stat-row">
              <span className="muted">Selected Sequence</span>
              <span>
                {bt ? formatIdSequence(bt.sequence, ' → ') : '—'}
              </span>
            </div>
            <div className="stat-row">
              <span className="muted">Best Reward</span>
              <strong>{formatMetric(bt?.bestReward)}</strong>
            </div>
            <div className="stat-row">
              <span className="muted">Total Time / Energy Used</span>
              <strong>
                {bt
                  ? `${bt.totalTimeUsed} min / ${bt.totalEnergyUsed} units`
                  : '—'}
              </strong>
            </div>
            <div className="stat-row">
              <span className="muted">Recursive Calls / Pruned</span>
              <strong>
                {bt ? `${bt.recursiveCalls} / ${bt.prunedBranches}` : '—'}
              </strong>
            </div>
            <div className="stat-row">
              <span className="muted">Engine Note</span>
              <span style={{ textAlign: 'right', maxWidth: '65%' }}>
                {bt?.note || '—'}
              </span>
            </div>
          </div>
        </section>

        {/* 5. Dijkstra */}
        <section className="card">
          <div className="delivery-card-top">
            <span className="badge badge-accepted">Supporting Graph</span>
            <span className="badge badge-demo">Policy A</span>
          </div>
          <h2 className="card-title">Dijkstra Shortest Path</h2>
          <p className="muted" style={{ fontSize: '0.88rem', marginTop: 0 }}>
            Dijkstra computes the shortest travel-time route through the current
            road network and sums battery energy along that path.
          </p>
          <div className="stat-list">
            <div className="stat-row">
              <span className="muted">Route Reachable</span>
              <strong>{formatBool(route?.reachable)}</strong>
            </div>
            <div className="stat-row">
              <span className="muted">Route Path</span>
              <span>
                {route
                  ? Array.isArray(route.nodes) && route.nodes.length > 0
                    ? route.nodes.join(' → ')
                    : 'None'
                  : '—'}
              </span>
            </div>
            <div className="stat-row">
              <span className="muted">Travel Time</span>
              <strong>
                {route?.reachable ? `${route.travelTime} min` : '—'}
              </strong>
            </div>
            <div className="stat-row">
              <span className="muted">Energy Cost</span>
              <strong>
                {route?.reachable ? `${route.energyCost} units` : '—'}
              </strong>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
