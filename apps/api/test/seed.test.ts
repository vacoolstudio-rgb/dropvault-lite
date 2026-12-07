import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { DEMO_DROP_DELAY_MS, runSeed } from '../src/seed/run-seed.js';
import { FakeClock } from '../src/shared/clock/fake.clock.js';
import { createPrismaClient, type PrismaClient } from '../src/shared/db/prisma.client.js';

import { loadTestConfig } from './helpers/test-app.js';

const SEED_GAMES = ['Star Forge', 'Pixel Raiders'];

// R4: seed shape and idempotency. The test database is shared with the other suites, so the
// assertions look only at what the seed itself creates and never delete anything.
describe('seed (R4)', () => {
  let prisma: PrismaClient;
  const clock = new FakeClock(new Date('2026-12-07T09:00:00.000Z'));

  beforeAll(() => {
    prisma = createPrismaClient(loadTestConfig());
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates 2 players, 2 games and 40 offers once, then skips', async () => {
    const first = await runSeed(prisma, clock);
    const second = await runSeed(prisma, clock);
    expect(second.skipped).toBe(true);
    if (!first.skipped) {
      expect(first).toEqual({ skipped: false, players: 2, games: 2, offers: 40 });
    }

    const alice = await prisma.player.findUnique({ where: { username: 'alice' } });
    const bob = await prisma.player.findUnique({ where: { username: 'bob' } });
    expect(alice?.role).toBe('admin');
    expect(bob?.role).toBe('player');

    const games = await prisma.game.findMany({ where: { name: { in: SEED_GAMES } } });
    expect(games).toHaveLength(2);
    const gameIds = games.map((game) => game.id);
    expect(await prisma.offer.count({ where: { gameId: { in: gameIds } } })).toBe(40);
    expect(
      await prisma.offerInventory.count({ where: { offer: { gameId: { in: gameIds } } } }),
    ).toBe(40);

    const categories = await prisma.offer.groupBy({
      by: ['category'],
      where: { gameId: { in: gameIds } },
      _count: { _all: true },
    });
    expect(categories.map((row) => row.category).toSorted((a, b) => a.localeCompare(b))).toEqual([
      'bundle',
      'currency_pack',
      'skin',
    ]);
  });

  it('includes at least one drop opening 2 minutes after seed time', async () => {
    const games = await prisma.game.findMany({ where: { name: { in: SEED_GAMES } } });
    const offers = await prisma.offer.findMany({
      where: { gameId: { in: games.map((game) => game.id) } },
    });
    const demo = offers.filter(
      (offer) => offer.opensAt.getTime() === offer.createdAt.getTime() + DEMO_DROP_DELAY_MS,
    );
    expect(demo.length).toBeGreaterThanOrEqual(1);
  });
});
