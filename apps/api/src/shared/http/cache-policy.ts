import type { App } from './app.types.js';

// One table decides what a client may keep (docs/DECISIONS.md "Caching during a live drop").
export type CacheClass = 'public-short' | 'validate' | 'no-store';

export const CACHE_CONTROL: Readonly<Record<CacheClass, string>> = {
  // the games list changes only when an admin adds one; a minute of staleness is fine
  'public-short': 'public, max-age=60, stale-while-revalidate=300',
  // the catalogue carries live counters: always revalidate, ETag makes the revalidation cheap
  validate: 'private, no-cache',
  // everything personal or transactional is never stored anywhere
  'no-store': 'no-store',
};

export function cacheClassFor(method: string, routeUrl: string | undefined): CacheClass {
  if (method !== 'GET' || routeUrl === undefined) return 'no-store';
  if (routeUrl === '/api/games') return 'public-short';
  if (routeUrl === '/api/offers' || routeUrl === '/api/offers/:id') return 'validate';
  return 'no-store';
}

// Runs after @fastify/etag: no-store responses lose the ETag it computed, the rest keep it.
export function registerCachePolicy(app: App): void {
  app.addHook('onSend', (request, reply, payload, done) => {
    const cacheClass = cacheClassFor(request.method, request.routeOptions.url);
    void reply.header('cache-control', CACHE_CONTROL[cacheClass]);
    if (cacheClass === 'no-store') void reply.removeHeader('etag');
    done(null, payload);
  });
}
