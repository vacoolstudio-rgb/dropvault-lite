import { QueryStatus } from '@reduxjs/toolkit/query';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { authApi } from '../features/auth/auth.api.js';
import { api } from '../shared/api/api.js';
import { sessionExpired } from '../shared/api/session-events.js';

import { createAppStore } from './store.js';

const unauthorized = (): Response =>
  Response.json(
    { error: { code: 'UNAUTHORIZED', message: 'Login required' } },
    { status: 401, headers: { 'x-server-time': '2026-12-07T10:00:00.000Z' } },
  );

const pendingQueries = (store: ReturnType<typeof createAppStore>): number =>
  Object.values(store.getState()[api.reducerPath].queries).filter(
    (entry) => entry?.status === QueryStatus.pending,
  ).length;

const settle = async (): Promise<void> => {
  await new Promise((resolve) => {
    setTimeout(resolve, 20);
  });
};

describe('unauthorized middleware', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('clears the session and marks the private data caches for refetch', () => {
    const store = createAppStore();
    store.dispatch(sessionExpired());
    expect(store.getState().session).toEqual({ player: null, resolved: true });
    expect(store.getState()[api.reducerPath].queries).toEqual({});
  });

  it('does not loop on auth/me: a 401 from me neither raises sessionExpired nor refetches', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(unauthorized()));
    vi.stubGlobal('fetch', fetchMock);
    const store = createAppStore();

    await store.dispatch(authApi.endpoints.me.initiate());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(store.getState().session).toEqual({ player: null, resolved: true });

    // the anonymous state is not an expired session; even an explicit sessionExpired must not refetch me
    store.dispatch(sessionExpired());
    await settle();
    expect(pendingQueries(store)).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
