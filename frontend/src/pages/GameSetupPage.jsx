import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { AVAILABLE_MAPS, DIFFICULTY_PRESETS } from '../data/demoData';
import { useGameActions } from '../hooks/useGameActions';
import { resetToDemo, setSetupOptions } from '../store/gameSlice';

export function GameSetupPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { selectedMapId, selectedDifficulty, loading, error } = useSelector(
    (state) => state.game
  );
  const { backendStatus } = useSelector((state) => state.ui);
  const { startShift } = useGameActions();

  const activePreset =
    DIFFICULTY_PRESETS.find((d) => d.id === selectedDifficulty) ||
    DIFFICULTY_PRESETS[1];

  const handleStartShift = async () => {
    const started = await startShift();
    if (!started) {
      dispatch(resetToDemo());
      sessionStorage.removeItem('clockwork_active_game_id');
    }
    navigate('/play');
  };

  return (
    <div>
      <div className="gameplay-header">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.6rem' }}>Shift Setup</h1>
          <p className="muted" style={{ margin: '0.25rem 0 0 0' }}>
            Configure your city sector and resource constraints before starting
            the shift.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {backendStatus === 'offline' && (
        <div className="alert alert-info">
          Backend API is currently offline. Starting a shift will open the
          read-only local demo preview until the Express server is running.
        </div>
      )}

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Select City Map</h2>
          <div className="stat-list">
            {AVAILABLE_MAPS.map((map) => (
              <button
                key={map.id}
                type="button"
                className={`option-card${
                  selectedMapId === map.id ? ' active' : ''
                }`}
                onClick={() => dispatch(setSetupOptions({ mapId: map.id }))}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: '0.35rem',
                  }}
                >
                  <strong>{map.name}</strong>
                  <span className="badge badge-accepted">Available</span>
                </div>
                <div className="muted" style={{ fontSize: '0.86rem' }}>
                  {map.intersections} intersections · {map.roads} roads —{' '}
                  {map.description}
                </div>
              </button>
            ))}
          </div>
          <p className="muted" style={{ fontSize: '0.82rem', marginTop: '0.75rem' }}>
            Only one city sector is available in the current MVP.
          </p>
        </section>

        <section className="card">
          <h2 className="card-title">Select Difficulty</h2>
          <div className="stat-list">
            {DIFFICULTY_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`option-card${
                  selectedDifficulty === preset.id ? ' active' : ''
                }`}
                onClick={() =>
                  dispatch(setSetupOptions({ difficulty: preset.id }))
                }
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: '0.3rem',
                  }}
                >
                  <strong>{preset.label}</strong>
                  <span className="muted" style={{ fontSize: '0.85rem' }}>
                    {preset.timeBudget} min · {preset.batteryBudget} battery
                  </span>
                </div>
                <div className="muted" style={{ fontSize: '0.85rem' }}>
                  {preset.summary}
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      <section className="card" style={{ marginTop: '1rem' }}>
        <h2 className="card-title">Time &amp; Battery Rules</h2>
        <div className="grid-3">
          <div className="stat-row">
            <span className="muted">Time Budget</span>
            <strong>{activePreset.timeBudget} min</strong>
          </div>
          <div className="stat-row">
            <span className="muted">Battery Budget</span>
            <strong>{activePreset.batteryBudget} units</strong>
          </div>
          <div className="stat-row">
            <span className="muted">Route Policy</span>
            <strong>Policy A (Min Time)</strong>
          </div>
        </div>

        <div className="controls-bar">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleStartShift}
            disabled={loading}
          >
            {loading ? 'Starting Shift...' : 'Start Shift'}
          </button>
        </div>
      </section>
    </div>
  );
}
