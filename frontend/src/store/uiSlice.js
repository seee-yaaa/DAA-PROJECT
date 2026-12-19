import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  backendStatus: 'unknown', // 'unknown' | 'online' | 'offline'
  databaseStatus: 'unknown',
  cppEngineAvailable: false,
  mobileMenuOpen: false,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setHealthStatus(state, action) {
      state.backendStatus = action.payload.backendStatus;
      state.databaseStatus = action.payload.databaseStatus ?? 'unknown';
      state.cppEngineAvailable = Boolean(action.payload.cppEngineAvailable);
    },
    toggleMobileMenu(state) {
      state.mobileMenuOpen = !state.mobileMenuOpen;
    },
    closeMobileMenu(state) {
      state.mobileMenuOpen = false;
    },
  },
});

export const { setHealthStatus, toggleMobileMenu, closeMobileMenu } =
  uiSlice.actions;

export default uiSlice.reducer;
