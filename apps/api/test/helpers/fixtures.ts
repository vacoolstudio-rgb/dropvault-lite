import { randomUUID } from 'node:crypto';

import { sign } from '@fastify/cookie';
import type { OfferCategory } from '@prisma/client';

import type { ConfigService } from '../../src/shared/config/config.service.js';
import type { PrismaClient } from '../../src/shared/db/prisma.client.js';
import type { App } from '../../src/shared/http/app.types.js';
import { encodeSessionValue, SESSION_COOKIE } from '../../src/shared/http/session.js';
import { hashPassword } from '../../src/shared/security/password-hash.js';

export const TEST_PASSWORD = 'test-password';
const SEEDED_AT = new Date('2026-01-01T00:00:00.000Z');
const cache: { hash?: string } = {};

async function passwordHash(): Promise<string> {
  cache.hash ??= await hashPassword(TEST_PASSWORD);
  return cache.hash;
}

export interface TestPlayer {
  readonly id: string;
  readonly username: string;
}

export async function createPlayer(
  prisma: PrismaClient,
  options: { role?: 'player' | 'admin'; username?: string } = {},
): Promise<TestPlayer> {
  const id = randomUUID();
  const username = options.username ?? `p_${id.slice(0, 8)}`;
  await prisma.player.create({
    data: {
      id,
      username,
      passwordHash: await passwordHash(),
      role: options.role ?? 'player',
      createdAt: SEEDED_AT,
    },
  });
  return { id, username };
}

export async function createPlayers(prisma: PrismaClient, count: number): Promise<TestPlayer[]> {
  const hash = await passwordHash();
  const players = Array.from({ length: count }, () => {
    const id = randomUUID();
    return { id, username: `p_${id.slice(0, 8)}` };
  });
  await prisma.player.createMany({
    data: players.map((player) => ({
      ...player,
      passwordHash: hash,
      role: 'player' as const,
      createdAt: SEEDED_AT,
    })),
  });
  return players;
}

export interface OfferOptions {
  readonly opensAt: Date;
  readonly stockTotal: number;
  readonly perPlayerLimit?: number;
  readonly priceMinor?: number;
  readonly category?: OfferCategory;
  readonly name?: string;
  readonly gameId?: string;
}

export async function createGame(prisma: PrismaClient, name?: string): Promise<string> {
  const id = randomUUID();
  await prisma.game.create({ data: { id, name: name ?? `game_${id.slice(0, 8)}` } });
  return id;
}

export async function createOffer(prisma: PrismaClient, options: OfferOptions): Promise<string> {
  const id = randomUUID();
  const gameId = options.gameId ?? (await createGame(prisma));
  await prisma.offer.create({
    data: {
      id,
      gameId,
      name: options.name ?? `offer_${id.slice(0, 8)}`,
      category: options.category ?? 'skin',
      priceMinor: options.priceMinor ?? 999,
      currency: 'USD',
      opensAt: options.opensAt,
      createdAt: SEEDED_AT,
      inventory: {
        create: { stockTotal: options.stockTotal, perPlayerLimit: options.perPlayerLimit ?? null },
      },
    },
  });
  return id;
}

export async function inventoryOf(
  prisma: PrismaClient,
  offerId: string,
): Promise<{ stockTotal: number; stockReserved: number; stockSold: number }> {
  const row = await prisma.offerInventory.findUniqueOrThrow({ where: { offerId } });
  return { stockTotal: row.stockTotal, stockReserved: row.stockReserved, stockSold: row.stockSold };
}

// A real signed cookie, minted without the login round-trip (used where hundreds are needed).
// Issued at the earliest test clock of the suite, inside the 24 h TTL for every test context.
const DEFAULT_ISSUED_AT = new Date('2026-12-07T09:00:00.000Z');

export function sessionCookie(
  config: ConfigService,
  playerId: string,
  issuedAt: Date = DEFAULT_ISSUED_AT,
): string {
  return `${SESSION_COOKIE}=${sign(encodeSessionValue(playerId, issuedAt), config.get('SESSION_SECRET'))}`;
}

// The login round-trip, for the tests that are about login itself.
export async function loginAs(
  app: App,
  username: string,
  password = TEST_PASSWORD,
): Promise<string> {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username, password },
  });
  if (response.statusCode !== 200) throw new Error(`login failed: ${response.body}`);
  const cookieHeader = response.headers['set-cookie'];
  const header = Array.isArray(cookieHeader) ? cookieHeader[0] : cookieHeader;
  if (header === undefined) throw new Error('no session cookie issued');
  return header.split(';', 1)[0] ?? '';
}
