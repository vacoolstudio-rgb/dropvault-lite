import type { PlayerView } from '@dropvault/contracts';
import { createSlice } from '@reduxjs/toolkit';

import { sessionExpired } from '../../shared/api/session-events.js';

import { authApi } from './auth.api.js';

export interface SessionState {
  // null until /auth/me answered once; then the player or `anonymous`
  readonly player: PlayerView | null;
  readonly resolved: boolean;
}

const initialState: SessionState = { player: null, resolved: false };

export const sessionSlice = createSlice({
  name: 'session',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(sessionExpired, () => ({ player: null, resolved: true }))
      .addMatcher(authApi.endpoints.me.matchFulfilled, (_state, action) => ({
        player: action.payload.player,
        resolved: true,
      }))
      // only a 401 means "not signed in"; a network failure on tab focus must not sign the player out
      .addMatcher(authApi.endpoints.me.matchRejected, (state, action) =>
        action.payload?.status === 401
          ? { player: null, resolved: true }
          : { ...state, resolved: true },
      )
      .addMatcher(authApi.endpoints.login.matchFulfilled, (_state, action) => ({
        player: action.payload.player,
        resolved: true,
      }))
      .addMatcher(authApi.endpoints.logout.matchFulfilled, () => ({
        player: null,
        resolved: true,
      }));
  },
});
