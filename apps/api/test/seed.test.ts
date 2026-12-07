import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { DEMO_DROP_DELAY_MS, runSeed } from '../src/seed/run-seed.js';
import { FakeClock } from '../src/shared/clock/fake.clock.js';
import { createPrismaClient, type PrismaClient } from '../src/shared/db/prisma.client.js';

import { loadTestConfig } from './helpers/test-app.js';

// R4: seed shape and idempotency. Runs against the shared test database, so it only asserts
// what the seed itself guarantees and never deletes anything.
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
    expect(await prisma.game.count()).toBe(2);
    expect(await prisma.offer.count()).toBe(40);
    expect(await prisma.offerInventory.count()).toBe(40);

    const categories = await prisma.offer.groupBy({ by: ['category'], _count: { _all: true } });
    expect(categories.map((row) => row.category).toSorted((a, b) => a.localeCompare(b))).toEqual([
      'bundle',
      'currency_pack',
      'skin',
    ]);
  });

  it('includes at least one drop opening 2 minutes after seed time', async () => {
    const seededAt = await prisma.offer.findFirst({ orderBy: { createdAt: 'asc' } });
    expect(seededAt).not.toBeNull();
    const demo = await prisma.offer.count({
      where: { opensAt: new Date(seededAt!.createdAt.getTime() + DEMO_DROP_DELAY_MS) },
    });
    expect(demo).toBeGreaterThanOrEqual(1);
  });
});
