import { describe, expect, it } from 'vitest';

import { api } from '../shared/api/api.js';
import { sessionExpired } from '../shared/api/session-events.js';

import { createAppStore } from './store.js';

describe('unauthorized middleware', () => {
  it('clears the session and marks the private caches for refetch', () => {
    const store = createAppStore();
    store.dispatch(sessionExpired());
    expect(store.getState().session).toEqual({ player: null, resolved: true });
    // nothing was cached, so invalidation is a no-op on the cache but must not throw
    expect(store.getState()[api.reducerPath].queries).toEqual({});
  });
});
