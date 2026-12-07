import type {
  AdminOrderList,
  OfferView,
  PaymentView,
  PurchaseList,
  ReservationView,
} from '@dropvault/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  createGame,
  createOffer,
  createPlayer,
  sessionCookie,
  type TestPlayer,
} from './helpers/fixtures.js';
import { createTestContext, type TestContext } from './helpers/test-app.js';
import { deliverWebhook } from './helpers/webhook.js';

const T0 = new Date('2026-12-07T16:00:00.000Z');

async function statusOf(response: Promise<{ statusCode: number }>): Promise<number> {
  const resolved = await response;
  return resolved.statusCode;
}

describe('purchases and admin (R16, R17, R23)', () => {
  let context: TestContext;

  const cookieOf = (player: TestPlayer) => sessionCookie(context.config, player.id);

  async function pay(
    player: TestPlayer,
    offerId: string,
    qty: number,
    status: 'succeeded' | 'failed',
  ) {
    const cookie = cookieOf(player);
    const reserved = await context.app.inject({
      method: 'POST',
      url: '/api/reservations',
      headers: { cookie },
      payload: { offerId, qty },
    });
    const paid = await context.app.inject({
      method: 'POST',
      url: '/api/payments',
      headers: { cookie },
      payload: { reservationId: reserved.json<ReservationView>().id },
    });
    const payment = paid.json<PaymentView>();
    await deliverWebhook(context.app, context.config, {
      eventId: `evt_${payment.id}_${status}`,
      paymentId: payment.id,
      status,
    });
    return payment;
  }

  beforeAll(async () => {
    context = await createTestContext(T0);
  });

  afterAll(async () => {
    await context.app.close();
  });

  it('R16/R17: my purchases list every attempt with its status; another player sees none of them', async () => {
    const buyer = await createPlayer(context.prisma);
    const other = await createPlayer(context.prisma);
    const offerA = await createOffer(context.prisma, {
      opensAt: T0,
      stockTotal: 5,
      name: 'Purchased Skin',
      priceMinor: 700,
    });
    const offerB = await createOffer(context.prisma, {
      opensAt: T0,
      stockTotal: 5,
      name: 'Declined Pack',
      priceMinor: 300,
    });
    const won = await pay(buyer, offerA, 2, 'succeeded');
    const lost = await pay(buyer, offerB, 1, 'failed');

    const mine = await context.app.inject({
      method: 'GET',
      url: '/api/me/purchases',
      headers: { cookie: cookieOf(buyer) },
    });
    expect(mine.statusCode).toBe(200);
    const items = mine.json<PurchaseList>().items;
    expect(items).toHaveLength(2);
    const byId = new Map(items.map((item) => [item.paymentId, item]));
    expect(byId.get(won.id)).toMatchObject({
      offerName: 'Purchased Skin',
      qty: 2,
      amountMinor: 1400,
      status: 'succeeded',
    });
    expect(byId.get(won.id)?.orderId).toBeDefined();
    expect(byId.get(lost.id)).toMatchObject({
      offerName: 'Declined Pack',
      qty: 1,
      amountMinor: 300,
      status: 'failed',
    });
    expect(byId.get(lost.id)?.orderId).toBeUndefined();

    const theirs = await context.app.inject({
      method: 'GET',
      url: '/api/me/purchases',
      headers: { cookie: cookieOf(other) },
    });
    expect(theirs.json<PurchaseList>().items).toEqual([]);
    expect(await statusOf(context.app.inject({ method: 'GET', url: '/api/me/purchases' }))).toBe(
      401,
    );
  });

  it('R23: an admin creates a drop and lists orders; a player gets 403', async () => {
    const admin = await createPlayer(context.prisma, { role: 'admin' });
    const player = await createPlayer(context.prisma);
    const gameId = await createGame(context.prisma);
    const draft = {
      gameId,
      name: 'Admin Drop',
      category: 'bundle',
      priceMinor: 1500,
      opensAt: new Date(T0.getTime() + 60_000).toISOString(),
      stockTotal: 12,
      perPlayerLimit: 1,
    };

    const created = await context.app.inject({
      method: 'POST',
      url: '/api/admin/offers',
      headers: { cookie: cookieOf(admin) },
      payload: draft,
    });
    expect(created.statusCode).toBe(201);
    const offer = created.json<OfferView>();
    expect(offer).toMatchObject({
      name: 'Admin Drop',
      category: 'bundle',
      priceMinor: 1500,
      currency: 'USD',
      stockTotal: 12,
      available: 12,
      perPlayerLimit: 1,
      gameId,
    });
    const visible = await context.app.inject({ method: 'GET', url: `/api/offers/${offer.id}` });
    expect(visible.statusCode).toBe(200);

    const forbidden = await context.app.inject({
      method: 'POST',
      url: '/api/admin/offers',
      headers: { cookie: cookieOf(player) },
      payload: draft,
    });
    expect(forbidden.statusCode).toBe(403);
    expect(forbidden.json()).toMatchObject({ error: { code: 'FORBIDDEN' } });
    const anonymous = await context.app.inject({
      method: 'POST',
      url: '/api/admin/offers',
      payload: draft,
    });
    expect(anonymous.statusCode).toBe(401);
    const unknownGame = await context.app.inject({
      method: 'POST',
      url: '/api/admin/offers',
      headers: { cookie: cookieOf(admin) },
      payload: { ...draft, gameId: '00000000-0000-0000-0000-000000000000' },
    });
    expect(unknownGame.statusCode).toBe(404);
    expect(unknownGame.json()).toMatchObject({ error: { code: 'GAME_NOT_FOUND' } });

    const offerId = await createOffer(context.prisma, {
      opensAt: T0,
      stockTotal: 5,
      name: 'Ordered Item',
    });
    await pay(player, offerId, 1, 'succeeded');
    const orders = await context.app.inject({
      method: 'GET',
      url: '/api/admin/orders?pageSize=50',
      headers: { cookie: cookieOf(admin) },
    });
    expect(orders.statusCode).toBe(200);
    const page = orders.json<AdminOrderList>();
    expect(page.total).toBeGreaterThanOrEqual(1);
    expect(
      page.items.some(
        (order) => order.playerUsername === player.username && order.offerName === 'Ordered Item',
      ),
    ).toBe(true);
    const playerCookie = cookieOf(player);
    const asPlayer = await context.app.inject({
      method: 'GET',
      url: '/api/admin/orders',
      headers: { cookie: playerCookie },
    });
    expect(asPlayer.statusCode).toBe(403);
  });
});
