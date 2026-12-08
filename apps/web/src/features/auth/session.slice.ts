import type { PlayerView } from '@dropvault/contracts';
import { createSlice } from '@reduxjs/toolkit';

import { sessionExpired } from '../../shared/api/session-events.js';

import { authApi } from './auth.api.js';

export interface SessionState {
  // null until /auth/me answered once; then the player or anonymous
  readonly player: PlayerView | null;
  // true once /auth/me gave a definite answer (200 or 401)
  readonly resolved: boolean;
  // /auth/me failed for another reason (network, 5xx): unresolved, RequireAuth offers a retry
  readonly failed: boolean;
}

const initialState: SessionState = { player: null, resolved: false, failed: false };

export const sessionSlice = createSlice({
  name: 'session',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(sessionExpired, () => ({ player: null, resolved: true, failed: false }))
      .addMatcher(authApi.endpoints.me.matchFulfilled, (_state, action) => ({
        player: action.payload.player,
        resolved: true,
        failed: false,
      }))
      .addMatcher(authApi.endpoints.me.matchRejected, (state, action) => {
        // RTK rejects a duplicate in-flight request through `condition`: nothing was learned
        if (action.meta.condition) return state;
        // only a 401 means "not signed in"; any other failure keeps the session unresolved
        return action.payload?.status === 401
          ? { player: null, resolved: true, failed: false }
          : { ...state, failed: true };
      })
      .addMatcher(authApi.endpoints.login.matchFulfilled, (_state, action) => ({
        player: action.payload.player,
        resolved: true,
        failed: false,
      }))
      .addMatcher(authApi.endpoints.logout.matchFulfilled, () => ({
        player: null,
        resolved: true,
        failed: false,
      }));
  },
});
