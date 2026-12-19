import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../services/api';
import {
  incrementShiftNumber,
  resetToDemo,
  setAnalysisState,
  setBaselineAnalysis,
  setError,
  setGameSession,
  setLoading,
  setSelectedRequestId,
} from '../store/gameSlice';
import { setHealthStatus } from '../store/uiSlice';

const ACTIVE_GAME_ID_KEY = 'clockwork_active_game_id';
const baselineStorageKey = (gameId) => `clockwork_baseline_${gameId}`;

// Shared across all hook instances so overlapping analysis calls never race.
let latestAnalysisRequestId = 0;

function loadSavedBaseline(gameId) {
  try {
    const raw = sessionStorage.getItem(baselineStorageKey(gameId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function useGameActions() {
  const dispatch = useDispatch();
  const { selectedMapId, selectedDifficulty, session, isDemoMode } =
    useSelector((state) => state.game);

  const refreshAnalysisForGame = useCallback(
    async (gameId, captureAsBaseline = false) => {
      const requestId = ++latestAnalysisRequestId;
      dispatch(setAnalysisState({ status: 'loading', message: null, result: null }));
      try {
        const result = await api.analyzeGame(gameId);
        if (
          requestId !== latestAnalysisRequestId ||
          sessionStorage.getItem(ACTIVE_GAME_ID_KEY) !== gameId
        ) {
          return null;
        }
        dispatch(
          setAnalysisState({
            status: 'ready',
            message: 'C++ engine analysis completed.',
            result,
          })
        );
        if (captureAsBaseline) {
          try {
            sessionStorage.setItem(
              baselineStorageKey(gameId),
              JSON.stringify(result)
            );
          } catch {
            // Ignore storage quota errors while still keeping baseline in Redux.
          }
          dispatch(setBaselineAnalysis(result));
        }
        return result;
      } catch (err) {
        if (
          requestId !== latestAnalysisRequestId ||
          sessionStorage.getItem(ACTIVE_GAME_ID_KEY) !== gameId
        ) {
          return null;
        }
        dispatch(
          setAnalysisState({
            status: err.code === 'ENGINE_NOT_READY' ? 'unavailable' : 'error',
            message: err.message,
            result: null,
          })
        );
        return null;
      }
    },
    [dispatch]
  );

  const checkHealth = useCallback(async () => {
    try {
      const health = await api.getHealth();
      dispatch(
        setHealthStatus({
          backendStatus: 'online',
          databaseStatus: health.database,
          cppEngineAvailable: health.cppEngineAvailable,
        })
      );
      return health;
    } catch {
      dispatch(
        setHealthStatus({
          backendStatus: 'offline',
          databaseStatus: 'unknown',
          cppEngineAvailable: false,
        })
      );
      return null;
    }
  }, [dispatch]);

  const restoreSession = useCallback(async () => {
    const storedGameId = sessionStorage.getItem(ACTIVE_GAME_ID_KEY);
    if (!storedGameId) {
      return false;
    }

    dispatch(setLoading(true));
    try {
      const restored = await api.getGame(storedGameId);
      if (sessionStorage.getItem(ACTIVE_GAME_ID_KEY) !== storedGameId) {
        return false;
      }
      const savedBaseline = loadSavedBaseline(restored.gameId);
      dispatch(setGameSession({ session: restored, isDemoMode: false }));
      dispatch(setBaselineAnalysis(savedBaseline));
      if (restored.status === 'active') {
        await refreshAnalysisForGame(restored.gameId, false);
      }
      return true;
    } catch (err) {
      if (sessionStorage.getItem(ACTIVE_GAME_ID_KEY) !== storedGameId) {
        return false;
      }
      if (err.status === 404 || err.code === 'GAME_NOT_FOUND') {
        sessionStorage.removeItem(ACTIVE_GAME_ID_KEY);
        sessionStorage.removeItem(baselineStorageKey(storedGameId));
        dispatch(resetToDemo());
      }
      return false;
    } finally {
      dispatch(setLoading(false));
    }
  }, [dispatch, refreshAnalysisForGame]);

  const startShift = useCallback(async () => {
    dispatch(setLoading(true));
    dispatch(setError(null));
    const previousGameId = sessionStorage.getItem(ACTIVE_GAME_ID_KEY);
    try {
      const created = await api.createGame(selectedMapId, selectedDifficulty);
      if (previousGameId && previousGameId !== created.gameId) {
        sessionStorage.removeItem(baselineStorageKey(previousGameId));
      }
      sessionStorage.setItem(ACTIVE_GAME_ID_KEY, created.gameId);
      dispatch(setGameSession({ session: created, isDemoMode: false }));
      dispatch(setSelectedRequestId(null));
      dispatch(setBaselineAnalysis(null));
      dispatch(incrementShiftNumber());
      await refreshAnalysisForGame(created.gameId, true);
      return true;
    } catch (err) {
      dispatch(
        setError(
          err.message ||
            'Backend server is unreachable. Showing local demo preview instead.'
        )
      );
      return false;
    } finally {
      dispatch(setLoading(false));
    }
  }, [dispatch, refreshAnalysisForGame, selectedDifficulty, selectedMapId]);

  const acceptDelivery = useCallback(
    async (requestId) => {
      if (isDemoMode) {
        dispatch(
          setError(
            'Demo preview is read-only. Start a live shift from Game Setup with the backend running to accept deliveries.'
          )
        );
        return false;
      }
      dispatch(setLoading(true));
      dispatch(setError(null));
      try {
        const updated = await api.acceptDelivery(session.gameId, requestId);
        dispatch(setGameSession({ session: updated, isDemoMode: false }));
        await refreshAnalysisForGame(updated.gameId, false);
        return true;
      } catch (err) {
        dispatch(setError(err.message));
        return false;
      } finally {
        dispatch(setLoading(false));
      }
    },
    [dispatch, isDemoMode, refreshAnalysisForGame, session.gameId]
  );

  const advanceTurn = useCallback(
    async (action = 'complete_current_delivery') => {
      if (isDemoMode) {
        dispatch(
          setError(
            'Demo preview is read-only. Start a live shift from Game Setup to advance turns.'
          )
        );
        return null;
      }
      dispatch(setLoading(true));
      dispatch(setError(null));
      try {
        const updated = await api.advanceGame(session.gameId, action);
        dispatch(setGameSession({ session: updated, isDemoMode: false }));
        if (updated.status === 'active') {
          await refreshAnalysisForGame(updated.gameId, false);
        }
        return updated;
      } catch (err) {
        dispatch(setError(err.message));
        return null;
      } finally {
        dispatch(setLoading(false));
      }
    },
    [dispatch, isDemoMode, refreshAnalysisForGame, session.gameId]
  );

  const runAnalysis = useCallback(async () => {
    if (isDemoMode) {
      dispatch(
        setAnalysisState({
          status: 'unavailable',
          message:
            'Live analysis requires an active backend game session and the compiled C++ CLI engine.',
          result: null,
        })
      );
      return null;
    }
    return refreshAnalysisForGame(session.gameId, false);
  }, [dispatch, isDemoMode, refreshAnalysisForGame, session.gameId]);

  const toggleRoad = useCallback(
    async (road) => {
      if (isDemoMode) {
        dispatch(
          setError(
            'Demo preview is read-only. Start a live shift to test road disruptions.'
          )
        );
        return false;
      }
      dispatch(setLoading(true));
      dispatch(setError(null));
      try {
        const updated = await api.applyRoadEvent(session.gameId, {
          from: road.from,
          to: road.to,
          open: !road.open,
        });
        dispatch(setGameSession({ session: updated, isDemoMode: false }));
        await refreshAnalysisForGame(updated.gameId, false);
        return true;
      } catch (err) {
        dispatch(setError(err.message));
        return false;
      } finally {
        dispatch(setLoading(false));
      }
    },
    [dispatch, isDemoMode, refreshAnalysisForGame, session.gameId]
  );

  const fetchResults = useCallback(async (gameId) => {
    return api.getResults(gameId);
  }, []);

  return {
    checkHealth,
    restoreSession,
    startShift,
    acceptDelivery,
    advanceTurn,
    runAnalysis,
    toggleRoad,
    fetchResults,
  };
}
