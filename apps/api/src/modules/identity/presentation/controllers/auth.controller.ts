import type { FastifyRequest } from 'fastify';

import type { Clock } from '../../../../shared/core/clock.interface.js';
import type { App, Controller } from '../../../../shared/http/app.types.js';
import {
  clearSessionCookie,
  currentPlayer,
  type SessionCookieOptions,
  sessionCookieValueOf,
  type SessionGuards,
  setSessionCookie,
} from '../../../../shared/http/session.js';
import { unwrap } from '../../../../shared/http/unwrap.js';
import type { AuthService } from '../../application/index.js';
import { LoginDto, SessionResponseDto } from '../dto/auth.dto.js';
import { toSessionResponse } from '../mappers/player.mapper.js';

export interface LoginRateLimit {
  readonly enabled: boolean;
  readonly max: number;
  readonly windowMs: number;
}

const usernameOf = (body: unknown): string =>
  typeof body === 'object' &&
  body !== null &&
  'username' in body &&
  typeof body.username === 'string'
    ? body.username
    : '';

export class AuthController implements Controller {
  constructor(
    private readonly auth: AuthService,
    private readonly guards: SessionGuards,
    private readonly cookie: SessionCookieOptions,
    private readonly loginLimit: LoginRateLimit,
    private readonly clock: Clock,
  ) {}

  register(app: App): void {
    app.post(
      '/api/auth/login',
      {
        schema: { body: LoginDto.schema, response: { 200: SessionResponseDto.schema } },
        // 10 attempts per minute per ip+username; off in tests (NODE_ENV=test) so inject storms stay green
        ...(this.loginLimit.enabled && {
          config: {
            rateLimit: {
              max: this.loginLimit.max,
              timeWindow: this.loginLimit.windowMs,
              keyGenerator: (request: FastifyRequest) =>
                `${request.ip}:${usernameOf(request.body)}`,
            },
          },
        }),
      },
      async (request, reply) => {
        const player = unwrap(await this.auth.login(request.body.username, request.body.password));
        setSessionCookie(reply, player.id, this.clock.now(), this.cookie);
        return toSessionResponse(player);
      },
    );

    app.post('/api/auth/logout', async (request, reply) => {
      // drop the cached session of whoever is logging out; anonymous callers still get a 204
      const value = sessionCookieValueOf(request);
      if (value !== undefined) this.auth.forget(value.playerId);
      clearSessionCookie(reply);
      await reply.status(204).send();
    });

    app.get(
      '/api/auth/me',
      {
        preValidation: this.guards.requireSession,
        schema: { response: { 200: SessionResponseDto.schema } },
      },
      (request) => toSessionResponse(currentPlayer(request)),
    );
  }
}
