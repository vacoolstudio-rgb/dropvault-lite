import type { ConfigService } from '../../shared/config/config.service.js';
import type { PrismaClient } from '../../shared/db/prisma.client.js';
import type { Controller } from '../../shared/http/app.types.js';
import { createSessionGuards, type SessionGuards } from '../../shared/http/session.js';

import { AuthService } from './application/index.js';
import { PrismaPlayerRepository } from './infrastructure/index.js';
import { AuthController } from './presentation/index.js';

export interface IdentityModule {
  readonly controllers: readonly Controller[];
  readonly guards: SessionGuards;
  readonly authService: AuthService;
}

export function createIdentityModule({
  prisma,
  config,
}: {
  prisma: PrismaClient;
  config: ConfigService;
}): IdentityModule {
  const authService = new AuthService(new PrismaPlayerRepository(prisma));
  const guards = createSessionGuards((playerId) => authService.resolveSession(playerId));
  const cookie = {
    maxAgeSeconds: config.get('SESSION_TTL_HOURS') * 3600,
    secure: config.get('COOKIE_SECURE'),
  };
  return { controllers: [new AuthController(authService, guards, cookie)], guards, authService };
}
