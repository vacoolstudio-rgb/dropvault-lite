import { InMemoryTtlCache } from '../../shared/cache/in-memory-ttl.cache.js';
import type { ConfigService } from '../../shared/config/config.service.js';
import type { Clock } from '../../shared/core/clock.interface.js';
import type { Logger } from '../../shared/core/logger.interface.js';
import type { PrismaClient } from '../../shared/db/prisma.client.js';
import type { Controller } from '../../shared/http/app.types.js';
import { createSessionGuards, type SessionGuards } from '../../shared/http/session.js';

import { AuthService } from './application/index.js';
import { PrismaPlayerRepository } from './infrastructure/index.js';
import { AuthController, type LoginRateLimit } from './presentation/index.js';

export interface IdentityModule {
  readonly controllers: readonly Controller[];
  readonly guards: SessionGuards;
  readonly authService: AuthService;
}

const SESSION_CACHE_TTL_MS = 30_000;
const SESSION_CACHE_MAX_ENTRIES = 10_000;

export function createIdentityModule({
  prisma,
  config,
  clock,
  logger,
}: {
  prisma: PrismaClient;
  config: ConfigService;
  clock: Clock;
  logger: Logger;
}): IdentityModule {
  const authService = new AuthService(
    new PrismaPlayerRepository(prisma),
    new InMemoryTtlCache(clock, {
      ttlMs: SESSION_CACHE_TTL_MS,
      maxEntries: SESSION_CACHE_MAX_ENTRIES,
    }),
    logger,
  );
  const ttlMs = config.get('SESSION_TTL_HOURS') * 3_600_000;
  const guards = createSessionGuards((playerId) => authService.resolveSession(playerId), {
    clock,
    ttlMs,
  });
  const cookie = { maxAgeSeconds: ttlMs / 1000, secure: config.get('COOKIE_SECURE') };
  const loginLimit: LoginRateLimit = {
    enabled: config.get('NODE_ENV') !== 'test',
    max: 10,
    windowMs: 60_000,
  };
  return {
    controllers: [new AuthController(authService, guards, cookie, loginLimit, clock)],
    guards,
    authService,
  };
}
