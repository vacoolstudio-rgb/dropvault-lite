import { configureStore } from '@reduxjs/toolkit';

import { api } from './api';

export const store = configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  // eslint-disable-next-line unicorn/prefer-spread -- RTK's middleware tuple type survives only concat()
  middleware: (getDefault) => getDefault().concat(api.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
