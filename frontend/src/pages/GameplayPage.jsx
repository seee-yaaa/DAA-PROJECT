import { useSelector, useDispatch } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { CityMap } from '../components/CityMap';
import { CourierStatusPanel } from '../components/CourierStatusPanel';
import { DeliveryBoard } from '../components/DeliveryBoard';
import { useGameActions } from '../hooks/useGameActions';
import { setSelectedRequestId } from '../store/gameSlice';

export function GameplayPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const {
    session,
    shiftNumber,
    isDemoMode,
    selectedRequestId,
    analysisStatus,
    analysisMessage,
    analysisResult,
    loading,
    error,
  } = useSelector((state) => state.game);

  const { acceptDelivery, advanceTurn, runAnalysis, toggleRoad } =
    useGameActions();

  const selectedDelivery = session.deliveries.find(
    (d) => d.id === selectedRequestId
  );
  const activeDelivery = session.deliveries.find(
    (d) => d.id === session.activeRequestId
  );

  const handleAccept = async () => {
    if (!selectedRequestId) return;
    await acceptDelivery(selectedRequestId);
  };

  const handleNextTurn = async () => {
    const updated = await advanceTurn('complete_current_delivery');
    if (updated && updated.status === 'finished') {
      navigate('/results');
    }
  };

  const handleEndShift = async () => {
    const updated = await advanceTurn('end_shift');
    if (updated) {
      navigate('/results');
    } else if (isDemoMode) {
      navigate('/results');
    }
  };

  return (
    <div>
      <header className="gameplay-header">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>
            Shift {String(shiftNumber).padStart(2, '0')} — {session.mapId}
          </h1>
          <span className="muted" style={{ fontSize: '0.88rem' }}>
            Game ID: {session.gameId} · Status: {session.status}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {isDemoMode && <span className="badge badge-demo">Demo Preview</span>}
          <div className="stat-row" style={{ gap: '0.6rem' }}>
            <span className="muted">SCORE</span>
            <strong style={{ color: 'var(--accent-cyan)', fontSize: '1.1rem' }}>
              {session.score}
            </strong>
          </div>
        </div>
      </header>

      {error && <div className="alert alert-error">{error}</div>}
      {isDemoMode && (
        <div className="alert alert-info">
          Viewing static development/demo data. Start a live shift from{' '}
          <Link to="/setup" style={{ textDecoration: 'underline' }}>
            Game Setup
          </Link>{' '}
          with the Express backend running to mutate state.
        </div>
      )}

      <div className="gameplay-grid">
        <CityMap
          nodes={session.nodes}
          roads={session.roads}
          currentNode={session.currentNode}
          selectedDestination={selectedDelivery?.destinationNode ?? null}
          activeDestination={activeDelivery?.destinationNode ?? null}
          routeNodes={analysisResult?.route?.nodes ?? []}
          onToggleRoad={toggleRoad}
          isDemoMode={isDemoMode}
        />

        <CourierStatusPanel
          session={session}
          routeInfo={analysisResult?.route ?? null}
        />

        <DeliveryBoard
          deliveries={session.deliveries}
          nodes={session.nodes}
          selectedRequestId={selectedRequestId}
          onSelectRequest={(id) => dispatch(setSelectedRequestId(id))}
          sortedDeliveries={analysisResult?.sortedDeliveries ?? null}
          greedyRequestId={
            analysisResult?.greedyRecommendation?.hasRecommendation
              ? analysisResult.greedyRecommendation.requestId
              : null
          }
          dpSelectedIds={
            analysisResult?.dynamicProgramming?.selectedRequestIds ?? []
          }
        />
      </div>

      <section className="card" style={{ marginTop: '1rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div>
            <h2 className="card-title" style={{ marginBottom: '0.2rem' }}>
              Courier Controls &amp; Algorithm Insights
            </h2>
            <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
              {analysisStatus === 'ready'
                ? 'Live C++ engine analysis loaded.'
                : analysisMessage ||
                  'Select a pending request to accept, or request an algorithm recommendation.'}
            </p>
          </div>

          <div className="controls-bar" style={{ marginTop: 0 }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={
                loading ||
                !selectedDelivery ||
                selectedDelivery.status !== 'pending' ||
                session.activeRequestId !== null
              }
              onClick={handleAccept}
            >
              Accept Delivery
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              disabled={loading || analysisStatus === 'loading'}
              onClick={runAnalysis}
            >
              {analysisStatus === 'loading'
                ? 'Analyzing...'
                : 'Recommend Delivery'}
            </button>

            <button
              type="button"
              className="btn btn-amber"
              disabled={loading || session.activeRequestId === null}
              onClick={handleNextTurn}
            >
              Next Turn
            </button>

            <Link to="/insights" className="btn btn-secondary">
              Algorithm Insights
            </Link>

            <button
              type="button"
              className="btn btn-secondary"
              disabled={loading}
              onClick={handleEndShift}
            >
              End Shift
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
