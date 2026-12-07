import type { PlayerRole } from '@dropvault/contracts';
import type { FastifyReply, FastifyRequest, preHandlerAsyncHookHandler } from 'fastify';

import { HttpError } from './http-error.js';

export const SESSION_COOKIE = 'sid';

export interface SessionPlayer {
  readonly id: string;
  readonly username: string;
  readonly role: PlayerRole;
}

declare module 'fastify' {
  interface FastifyRequest {
    sessionPlayer?: SessionPlayer;
  }
}

// Resolves the signed cookie to a player. Provided by the identity module, used by every module.
export type SessionResolver = (playerId: string) => Promise<SessionPlayer | null>;

export interface SessionGuards {
  readonly requireSession: preHandlerAsyncHookHandler;
  readonly requireRole: (role: PlayerRole) => preHandlerAsyncHookHandler;
}

const unauthorized = (): HttpError => new HttpError(401, 'UNAUTHORIZED', 'Login required');

export function createSessionGuards(resolve: SessionResolver): SessionGuards {
  const authenticate = async (request: FastifyRequest): Promise<SessionPlayer> => {
    const raw = request.cookies[SESSION_COOKIE];
    if (raw === undefined) throw unauthorized();
    const unsigned = request.unsignCookie(raw);
    if (!unsigned.valid) throw unauthorized();
    const player = await resolve(unsigned.value);
    if (player === null) throw unauthorized();
    return player;
  };
  const requireSession: preHandlerAsyncHookHandler = async (request) => {
    request.sessionPlayer = await authenticate(request);
  };
  const requireRole =
    (role: PlayerRole): preHandlerAsyncHookHandler =>
    async (request) => {
      const player = await authenticate(request);
      if (player.role !== role) throw new HttpError(403, 'FORBIDDEN', `Requires role ${role}`);
      request.sessionPlayer = player;
    };
  return { requireSession, requireRole };
}

// Owner comes from the cookie only (invariant 6). Called after requireSession ran.
export function currentPlayer(request: FastifyRequest): SessionPlayer {
  if (request.sessionPlayer === undefined) throw unauthorized();
  return request.sessionPlayer;
}

export function setSessionCookie(reply: FastifyReply, playerId: string): void {
  void reply.setCookie(SESSION_COOKIE, playerId, {
    signed: true,
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  });
}

export function clearSessionCookie(reply: FastifyReply): void {
  void reply.clearCookie(SESSION_COOKIE, { path: '/' });
}
