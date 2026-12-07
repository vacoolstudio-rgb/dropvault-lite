import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit';

import { sessionSlice } from '../features/auth/session.slice.js';
import { api } from '../shared/api/api.js';
import { sessionExpired } from '../shared/api/session-events.js';

// A 401 anywhere drops every private cache entry, so nothing of the old session lingers.
const listener = createListenerMiddleware();
listener.startListening({
  actionCreator: sessionExpired,
  effect: (_action, { dispatch }) => {
    dispatch(api.util.resetApiState());
  },
});

export const store = configureStore({
  reducer: { [api.reducerPath]: api.reducer, session: sessionSlice.reducer },
  middleware: (getDefault) =>
    // eslint-disable-next-line unicorn/prefer-spread -- RTK's middleware tuple type survives only concat()
    getDefault().prepend(listener.middleware).concat(api.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
