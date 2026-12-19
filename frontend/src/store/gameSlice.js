import { createSlice } from '@reduxjs/toolkit';
import { DEMO_GAME_SESSION } from '../data/demoData';

const initialState = {
  selectedMapId: 'city-01',
  selectedDifficulty: 'normal',
  shiftNumber: 1,
  session: DEMO_GAME_SESSION,
  isDemoMode: true,
  selectedRequestId: null,
  baselineAnalysis: null,
  analysisStatus: 'idle', // 'idle' | 'loading' | 'ready' | 'unavailable' | 'error'
  analysisMessage: null,
  analysisResult: null,
  loading: false,
  error: null,
};

const gameSlice = createSlice({
  name: 'game',
  initialState,
  reducers: {
    setSetupOptions(state, action) {
      if (action.payload.mapId) {
        state.selectedMapId = action.payload.mapId;
      }
      if (action.payload.difficulty) {
        state.selectedDifficulty = action.payload.difficulty;
      }
    },
    setLoading(state, action) {
      state.loading = action.payload;
    },
    setError(state, action) {
      state.error = action.payload;
    },
    setGameSession(state, action) {
      state.session = action.payload.session;
      state.isDemoMode = Boolean(action.payload.isDemoMode);
      state.error = null;
    },
    setSelectedRequestId(state, action) {
      state.selectedRequestId = action.payload;
    },
    setBaselineAnalysis(state, action) {
      state.baselineAnalysis = action.payload;
    },
    setAnalysisState(state, action) {
      state.analysisStatus = action.payload.status;
      state.analysisMessage = action.payload.message ?? null;
      state.analysisResult = action.payload.result ?? null;
    },
    incrementShiftNumber(state) {
      state.shiftNumber += 1;
    },
    resetToDemo(state) {
      state.session = DEMO_GAME_SESSION;
      state.isDemoMode = true;
      state.selectedRequestId = null;
      state.baselineAnalysis = null;
      state.analysisStatus = 'idle';
      state.analysisMessage = null;
      state.analysisResult = null;
      state.error = null;
    },
  },
});

export const {
  setSetupOptions,
  setLoading,
  setError,
  setGameSession,
  setSelectedRequestId,
  setBaselineAnalysis,
  setAnalysisState,
  incrementShiftNumber,
  resetToDemo,
} = gameSlice.actions;

export default gameSlice.reducer;
