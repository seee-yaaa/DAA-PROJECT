import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../services/api';
import {
  incrementShiftNumber,
  setAnalysisState,
  setError,
  setGameSession,
  setLoading,
  setSelectedRequestId,
} from '../store/gameSlice';
import { setHealthStatus } from '../store/uiSlice';

export function useGameActions() {
  const dispatch = useDispatch();
  const { selectedMapId, selectedDifficulty, session, isDemoMode } = useSelector(
    (state) => state.game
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

  const startShift = useCallback(async () => {
    dispatch(setLoading(true));
    dispatch(setError(null));
    try {
      const created = await api.createGame(selectedMapId, selectedDifficulty);
      dispatch(setGameSession({ session: created, isDemoMode: false }));
      dispatch(setSelectedRequestId(null));
      dispatch(incrementShiftNumber());
      dispatch(setAnalysisState({ status: 'idle', message: null, result: null }));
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
  }, [dispatch, selectedDifficulty, selectedMapId]);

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
        return true;
      } catch (err) {
        dispatch(setError(err.message));
        return false;
      } finally {
        dispatch(setLoading(false));
      }
    },
    [dispatch, isDemoMode, session.gameId]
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
        return updated;
      } catch (err) {
        dispatch(setError(err.message));
        return null;
      } finally {
        dispatch(setLoading(false));
      }
    },
    [dispatch, isDemoMode, session.gameId]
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
    dispatch(setAnalysisState({ status: 'loading', message: null, result: null }));
    try {
      const result = await api.analyzeGame(session.gameId);
      dispatch(
        setAnalysisState({
          status: 'ready',
          message: 'C++ engine analysis completed.',
          result,
        })
      );
      return result;
    } catch (err) {
      dispatch(
        setAnalysisState({
          status: err.code === 'ENGINE_NOT_READY' ? 'unavailable' : 'error',
          message: err.message,
          result: null,
        })
      );
      return null;
    }
  }, [dispatch, isDemoMode, session.gameId]);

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
        return true;
      } catch (err) {
        dispatch(setError(err.message));
        return false;
      } finally {
        dispatch(setLoading(false));
      }
    },
    [dispatch, isDemoMode, session.gameId]
  );

  return {
    checkHealth,
    startShift,
    acceptDelivery,
    advanceTurn,
    runAnalysis,
    toggleRoad,
  };
}
