import type { OfferList, OfferView } from '@dropvault/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createGame, createOffer, createPlayer, sessionCookie } from './helpers/fixtures.js';
import { createTestContext, type TestContext } from './helpers/test-app.js';

const T0 = new Date('2026-12-07T14:00:00.000Z');
const HOUR = 3_600_000;

const names = (page: OfferList): string[] => page.items.map((item) => item.name);

describe('catalog (R1, R2)', () => {
  let context: TestContext;
  let gameId: string;
  const ids: Record<string, string> = {};

  const list = async (query: string): Promise<OfferList> => {
    const response = await context.app.inject({
      method: 'GET',
      url: `/api/offers?gameId=${gameId}${query}`,
    });
    expect(response.statusCode).toBe(200);
    return response.json<OfferList>();
  };

  beforeAll(async () => {
    context = await createTestContext(T0);
    gameId = await createGame(context.prisma);
    ids['pastPack'] = await createOffer(context.prisma, {
      gameId,
      name: 'Alpha Coin Pack',
      category: 'currency_pack',
      opensAt: new Date(T0.getTime() - 2 * HOUR),
      stockTotal: 5,
    });
    ids['pastSkin'] = await createOffer(context.prisma, {
      gameId,
      name: 'Beta Skin',
      category: 'skin',
      opensAt: new Date(T0.getTime() - HOUR),
      stockTotal: 1,
    });
    ids['soonBundle'] = await createOffer(context.prisma, {
      gameId,
      name: 'Gamma Bundle',
      category: 'bundle',
      opensAt: new Date(T0.getTime() + HOUR),
      stockTotal: 3,
    });
    ids['laterPack'] = await createOffer(context.prisma, {
      gameId,
      name: 'Delta Coin Pack',
      category: 'currency_pack',
      opensAt: new Date(T0.getTime() + 2 * HOUR),
      stockTotal: 8,
      perPlayerLimit: 2,
    });
    // Beta Skin's only unit gets reserved, so it is open but not live.
    const player = await createPlayer(context.prisma);
    const reserved = await context.app.inject({
      method: 'POST',
      url: '/api/reservations',
      headers: { cookie: sessionCookie(context.config, player.id) },
      payload: { offerId: ids['pastSkin'], qty: 1 },
    });
    expect(reserved.statusCode).toBe(201);
  });

  afterAll(async () => {
    await context.app.close();
  });

  it("lists a game's offers ordered by opensAt then id, with totals and paging", async () => {
    const all = await list('');
    expect(names(all)).toEqual(['Alpha Coin Pack', 'Beta Skin', 'Gamma Bundle', 'Delta Coin Pack']);
    expect(all).toMatchObject({ page: 1, pageSize: 20, total: 4 });
    const second = await list('&page=2&pageSize=3');
    expect(names(second)).toEqual(['Delta Coin Pack']);
    expect(second).toMatchObject({ page: 2, pageSize: 3, total: 4 });
    const beyond = await list('&page=9&pageSize=3');
    expect(beyond).toMatchObject({ items: [], page: 9, pageSize: 3, total: 4 });
  });

  it('R1: searches by name, case-insensitively', async () => {
    expect(names(await list('&q=coin'))).toEqual(['Alpha Coin Pack', 'Delta Coin Pack']);
    expect(names(await list('&q=SKIN'))).toEqual(['Beta Skin']);
    expect(names(await list('&q=%25'))).toEqual([]);
  });

  it('R2: filters by category, opening date range and live', async () => {
    expect(names(await list('&category=bundle'))).toEqual(['Gamma Bundle']);
    const from = encodeURIComponent(T0.toISOString());
    const to = encodeURIComponent(new Date(T0.getTime() + HOUR).toISOString());
    expect(names(await list(`&opensFrom=${from}&opensTo=${to}`))).toEqual(['Gamma Bundle']);
    expect(names(await list('&live=true'))).toEqual(['Alpha Coin Pack']);
    expect(names(await list('&live=false'))).toHaveLength(4);
    const invalid = await context.app.inject({ method: 'GET', url: '/api/offers?category=hat' });
    expect(invalid.statusCode).toBe(400);
    const tooFar = await context.app.inject({ method: 'GET', url: '/api/offers?page=101' });
    expect(tooFar.statusCode).toBe(400);
    expect(tooFar.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('returns one offer with available units and the per-player limit, 404 for unknown ids', async () => {
    const skin = await context.app.inject({ method: 'GET', url: `/api/offers/${ids['pastSkin']}` });
    expect(skin.statusCode).toBe(200);
    expect(skin.json<OfferView>()).toMatchObject({
      name: 'Beta Skin',
      stockTotal: 1,
      stockReserved: 1,
      available: 0,
      perPlayerLimit: null,
      gameId,
    });
    const pack = await context.app.inject({
      method: 'GET',
      url: `/api/offers/${ids['laterPack']}`,
    });
    expect(pack.json<OfferView>()).toMatchObject({ available: 8, perPlayerLimit: 2 });
    const missing = await context.app.inject({
      method: 'GET',
      url: '/api/offers/00000000-0000-0000-0000-000000000000',
    });
    expect(missing.statusCode).toBe(404);
    expect(missing.json()).toMatchObject({ error: { code: 'OFFER_NOT_FOUND' } });
    const malformed = await context.app.inject({ method: 'GET', url: '/api/offers/not-a-uuid' });
    expect(malformed.statusCode).toBe(404);
    expect(malformed.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
    const trailingSlash = await context.app.inject({ method: 'GET', url: '/api/offers/' });
    expect(trailingSlash.statusCode).toBe(404);
  });

  it('lists games', async () => {
    const response = await context.app.inject({ method: 'GET', url: '/api/games' });
    expect(response.statusCode).toBe(200);
    expect(
      response.json<{ items: { id: string }[] }>().items.some((game) => game.id === gameId),
    ).toBe(true);
  });
});
