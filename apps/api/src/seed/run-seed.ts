import { randomUUID } from 'node:crypto';

import type { OfferCategory } from '@prisma/client';

import type { Clock } from '../shared/core/clock.interface.js';
import { Prisma, type PrismaClient } from '../shared/db/prisma.client.js';
import { hashPassword } from '../shared/security/password-hash.js';

// eslint-disable-next-line sonarjs/no-hardcoded-passwords -- demo login for the seeded players, documented in README
export const SEED_PASSWORD = 'dropvault';
export const DEMO_DROP_DELAY_MS = 2 * 60_000;

const GAMES = ['Star Forge', 'Pixel Raiders'] as const;
const CATEGORIES: readonly OfferCategory[] = ['currency_pack', 'skin', 'bundle'];
const NAMES: Record<OfferCategory, readonly string[]> = {
  currency_pack: ['Starter Coins', 'Pile of Gems', 'Vault of Credits', 'Mega Crystal Pack'],
  skin: ['Neon Visor Skin', 'Obsidian Blade Skin', 'Solar Wing Skin', 'Frost Armor Skin'],
  bundle: ['Founder Bundle', 'Raid Night Bundle', 'Season Pass Bundle', 'Collector Bundle'],
};
const PRICES_MINOR = [199, 499, 999, 1999, 2999, 4999] as const;
const STOCKS = [5, 10, 20, 40, 60] as const;
const MINUTE = 60_000;
// Offsets from seed time for the 20 offers of each game; index 8 is the demo drop (R4).
const OPENS_AT_OFFSETS_MS = [
  -240 * MINUTE,
  -180 * MINUTE,
  -120 * MINUTE,
  -90 * MINUTE,
  -60 * MINUTE,
  -45 * MINUTE,
  -30 * MINUTE,
  -10 * MINUTE,
  DEMO_DROP_DELAY_MS,
  10 * MINUTE,
  30 * MINUTE,
  60 * MINUTE,
  3 * 60 * MINUTE,
  6 * 60 * MINUTE,
  12 * 60 * MINUTE,
  24 * 60 * MINUTE,
  36 * 60 * MINUTE,
  48 * 60 * MINUTE,
  72 * 60 * MINUTE,
  120 * 60 * MINUTE,
];

export interface SeedSummary {
  readonly skipped: boolean;
  readonly players: number;
  readonly games: number;
  readonly offers: number;
}

const pick = <T>(values: readonly T[], index: number): T => {
  const value = values[index % values.length];
  if (value === undefined) throw new Error('empty seed table');
  return value;
};

// Idempotent: a database that already holds the seed's games is left untouched.
export async function runSeed(prisma: PrismaClient, clock: Clock): Promise<SeedSummary> {
  const existingGames = await prisma.game.count({ where: { name: { in: [...GAMES] } } });
  if (existingGames > 0) return { skipped: true, players: 0, games: 0, offers: 0 };

  const now = clock.now();
  const passwordHash = await hashPassword(SEED_PASSWORD);
  const players = [
    { id: randomUUID(), username: 'alice', passwordHash, role: 'admin' as const, createdAt: now },
    { id: randomUUID(), username: 'bob', passwordHash, role: 'player' as const, createdAt: now },
  ];
  const games = GAMES.map((name) => ({ id: randomUUID(), name }));

  const offers = games.flatMap((game, gameIndex) =>
    OPENS_AT_OFFSETS_MS.map((offset, index) => {
      const category = pick(CATEGORIES, index);
      const variant = Math.floor(index / CATEGORIES.length);
      return {
        id: randomUUID(),
        gameId: game.id,
        name: `${pick(NAMES[category], variant)} ${String.fromCodePoint(65 + gameIndex)}${variant + 1}`,
        category,
        priceMinor: pick(PRICES_MINOR, index + gameIndex),
        currency: 'USD',
        opensAt: new Date(now.getTime() + offset),
        createdAt: now,
        stockTotal: pick(STOCKS, index + gameIndex),
        perPlayerLimit: index % 4 === 0 ? 2 : null,
      };
    }),
  );

  await prisma.$transaction(
    async (tx) => {
      await tx.player.createMany({ data: players });
      await tx.game.createMany({ data: games });
      await tx.offer.createMany({
        data: offers.map((offer) => ({
          id: offer.id,
          gameId: offer.gameId,
          name: offer.name,
          category: offer.category,
          priceMinor: offer.priceMinor,
          currency: offer.currency,
          opensAt: offer.opensAt,
          createdAt: offer.createdAt,
        })),
      });
      await tx.offerInventory.createMany({
        data: offers.map((offer) => ({
          offerId: offer.id,
          stockTotal: offer.stockTotal,
          perPlayerLimit: offer.perPlayerLimit,
        })),
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );

  return { skipped: false, players: players.length, games: games.length, offers: offers.length };
}
