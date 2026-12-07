import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';

import { authApi } from '../features/auth/auth.api.js';
import { sessionSlice } from '../features/auth/session.slice.js';
import { api, PRIVATE_DATA_TAGS } from '../shared/api/api.js';
import { sessionExpired } from '../shared/api/session-events.js';

// A 401 anywhere: the session slice clears itself and the private data caches are dropped.
// Never `Session` here — see PRIVATE_DATA_TAGS.
export const unauthorizedListener = createListenerMiddleware();
unauthorizedListener.startListening({
  actionCreator: sessionExpired,
  effect: (_action, { dispatch }) => {
    dispatch(api.util.invalidateTags([...PRIVATE_DATA_TAGS]));
  },
});
// A passive expiry (me answers 401 on load or focus) must not leave the previous player's data cached.
unauthorizedListener.startListening({
  matcher: authApi.endpoints.me.matchRejected,
  effect: (action, { dispatch }) => {
    if (action.payload?.status === 401) dispatch(api.util.invalidateTags([...PRIVATE_DATA_TAGS]));
  },
});

export function createAppStore(): ReturnType<typeof buildStore> {
  return buildStore();
}

function buildStore() {
  return configureStore({
    reducer: { [api.reducerPath]: api.reducer, session: sessionSlice.reducer },
    middleware: (getDefault) =>
      // eslint-disable-next-line unicorn/prefer-spread -- RTK's middleware tuple type survives only concat()
      getDefault().prepend(unauthorizedListener.middleware).concat(api.middleware),
  });
}

export const store = buildStore();
// focus / visibilitychange listeners: refetchOnFocus and skipPollingIfUnfocused depend on them.
setupListeners(store.dispatch);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
