import { QueryStatus } from '@reduxjs/toolkit/query';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { authApi } from '../features/auth/auth.api.js';
import { ordersApi } from '../features/orders/orders.api.js';
import { api } from '../shared/api/api.js';
import { sessionExpired } from '../shared/api/session-events.js';

import { createAppStore } from './store.js';

const json = (status: number, body: unknown): Response =>
  Response.json(body, {
    status,
    headers: { 'x-server-time': '2026-12-07T10:00:00.000Z', 'cache-control': 'no-store' },
  });
const unauthorized = (): Response =>
  json(401, { error: { code: 'UNAUTHORIZED', message: 'Login required' } });
const session = (): Response =>
  json(200, {
    player: { id: '00000000-0000-4000-8000-000000000001', username: 'alice', role: 'player' },
  });
const purchases = (): Response => json(200, { items: [] });

const pendingQueries = (store: ReturnType<typeof createAppStore>): number =>
  Object.values(store.getState()[api.reducerPath].queries).filter(
    (entry) => entry?.status === QueryStatus.pending,
  ).length;

const urlOf = (input: RequestInfo | URL): string =>
  input instanceof Request ? input.url : String(input);

describe('session and the unauthorized middleware', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('sessionExpired drops the private data caches but never Session', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((input: RequestInfo | URL) =>
      Promise.resolve(urlOf(input).endsWith('/auth/me') ? session() : purchases()),
    );
    vi.stubGlobal('fetch', fetchMock);
    const store = createAppStore();
    const me = store.dispatch(authApi.endpoints.me.initiate());
    const mine = store.dispatch(ordersApi.endpoints.purchases.initiate());
    await vi.runAllTimersAsync();
    expect(store.getState().session.player?.username).toBe('alice');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    store.dispatch(sessionExpired());
    await vi.runAllTimersAsync();
    // purchases (Purchases tag) refetched once; me (Session tag) did not
    const urls = fetchMock.mock.calls.map(([input]) => urlOf(input));
    expect(urls.filter((url) => url.endsWith('/me/purchases'))).toHaveLength(2);
    expect(urls.filter((url) => url.endsWith('/auth/me'))).toHaveLength(1);
    expect(store.getState().session).toEqual({ player: null, resolved: true, failed: false });
    me.unsubscribe();
    mine.unsubscribe();
  });

  it('does not loop on auth/me: a 401 from me neither raises sessionExpired nor refetches', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(() => Promise.resolve(unauthorized()));
    vi.stubGlobal('fetch', fetchMock);
    const store = createAppStore();
    await store.dispatch(authApi.endpoints.me.initiate());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(store.getState().session).toEqual({ player: null, resolved: true, failed: false });
    store.dispatch(sessionExpired());
    await vi.runAllTimersAsync();
    expect(pendingQueries(store)).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('a duplicate in-flight me (condition rejection) and a network failure leave the session unresolved', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    vi.stubGlobal('fetch', fetchMock);
    const store = createAppStore();
    const first = store.dispatch(authApi.endpoints.me.initiate());
    const second = store.dispatch(authApi.endpoints.me.initiate());
    await vi.runAllTimersAsync();
    await Promise.allSettled([first, second]);
    // network failure (retried for GET, then rejected): not signed out, not resolved, retry offered
    expect(store.getState().session).toEqual({ player: null, resolved: false, failed: true });
    first.unsubscribe();
    second.unsubscribe();
  });
});
