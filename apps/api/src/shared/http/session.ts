import type { PlayerRole } from '@dropvault/contracts';
import type { FastifyReply, FastifyRequest, preValidationAsyncHookHandler } from 'fastify';

import type { Clock } from '../core/clock.interface.js';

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

export interface SessionGuardOptions {
  readonly clock: Clock;
  readonly ttlMs: number;
}

// Cookie value: `<playerId>.<issuedAtMs>` under one signature. The server checks the age itself,
// so an intercepted value stops working after SESSION_TTL_HOURS even if the browser kept it.
export interface SessionCookieValue {
  readonly playerId: string;
  readonly issuedAt: Date;
}

export const encodeSessionValue = (playerId: string, issuedAt: Date): string =>
  `${playerId}.${issuedAt.getTime()}`;

const decodeSessionValue = (value: string): SessionCookieValue | undefined => {
  const separator = value.lastIndexOf('.');
  if (separator <= 0) return undefined;
  const issuedAtMs = Number(value.slice(separator + 1));
  return Number.isSafeInteger(issuedAtMs)
    ? { playerId: value.slice(0, separator), issuedAt: new Date(issuedAtMs) }
    : undefined;
};

// The one place that reads the session cookie: unsigns it and parses the value (guards, logout).
export function sessionCookieValueOf(request: FastifyRequest): SessionCookieValue | undefined {
  const raw = request.cookies[SESSION_COOKIE];
  if (raw === undefined) return undefined;
  const unsigned = request.unsignCookie(raw);
  return unsigned.valid ? decodeSessionValue(unsigned.value) : undefined;
}

// Registered as preValidation: authentication comes before body validation, so an anonymous caller
// always gets 401 and never a 400 that describes the expected body.
export interface SessionGuards {
  readonly requireSession: preValidationAsyncHookHandler;
  readonly requireRole: (role: PlayerRole) => preValidationAsyncHookHandler;
}

const unauthorized = (): HttpError => new HttpError(401, 'UNAUTHORIZED', 'Login required');

export function createSessionGuards(
  resolve: SessionResolver,
  options: SessionGuardOptions,
): SessionGuards {
  const authenticate = async (request: FastifyRequest): Promise<SessionPlayer> => {
    const value = sessionCookieValueOf(request);
    // age is judged by the server clock, not by the browser's Max-Age
    if (
      value === undefined ||
      options.clock.now().getTime() - value.issuedAt.getTime() > options.ttlMs
    ) {
      throw unauthorized();
    }
    const player = await resolve(value.playerId);
    if (player === null) throw unauthorized();
    return player;
  };
  const requireSession: preValidationAsyncHookHandler = async (request) => {
    request.sessionPlayer = await authenticate(request);
    // documented Fastify way to add request-scoped context to the log
    request.log = request.log.child({ playerId: request.sessionPlayer.id });
  };
  const requireRole =
    (role: PlayerRole): preValidationAsyncHookHandler =>
    async (request) => {
      const player = await authenticate(request);
      if (player.role !== role) throw new HttpError(403, 'FORBIDDEN', `Requires role ${role}`);
      request.sessionPlayer = player;
      request.log = request.log.child({ playerId: player.id });
    };
  return { requireSession, requireRole };
}

// Owner comes from the cookie only (invariant 6). Called after requireSession ran.
export function currentPlayer(request: FastifyRequest): SessionPlayer {
  if (request.sessionPlayer === undefined) throw unauthorized();
  return request.sessionPlayer;
}

export interface SessionCookieOptions {
  readonly maxAgeSeconds: number;
  readonly secure: boolean;
}

export function setSessionCookie(
  reply: FastifyReply,
  playerId: string,
  issuedAt: Date,
  options: SessionCookieOptions,
): void {
  void reply.setCookie(SESSION_COOKIE, encodeSessionValue(playerId, issuedAt), {
    signed: true,
    httpOnly: true,
    sameSite: 'lax',
    secure: options.secure,
    maxAge: options.maxAgeSeconds,
    path: '/',
  });
}

export function clearSessionCookie(reply: FastifyReply): void {
  void reply.clearCookie(SESSION_COOKIE, { path: '/' });
}
