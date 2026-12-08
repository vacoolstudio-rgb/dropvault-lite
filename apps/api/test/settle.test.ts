import type { PaymentView, ReservationView, SettleResult } from '@dropvault/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  createOffer,
  createPlayer,
  inventoryOf,
  sessionCookie,
  type TestPlayer,
} from './helpers/fixtures.js';
import { createTestContext, type TestContext } from './helpers/test-app.js';

const T0 = new Date('2026-12-07T21:00:00.000Z');

describe('mock provider settle (R10) through the transport seam', () => {
  let context: TestContext;

  async function reserveAndPay(player: TestPlayer, offerId: string, app = context.app) {
    const cookie = sessionCookie(context.config, player.id);
    const reserved = await app.inject({
      method: 'POST',
      url: '/api/reservations',
      headers: { cookie },
      payload: { offerId, qty: 1 },
    });
    const reservationId = reserved.json<ReservationView>().id;
    const paid = await app.inject({
      method: 'POST',
      url: '/api/payments',
      headers: { cookie },
      payload: { reservationId },
    });
    return { cookie, payment: paid.json<PaymentView>() };
  }

  beforeAll(async () => {
    context = await createTestContext(T0);
  });

  afterAll(async () => {
    await context.app.close();
  });

  it('delivers the signed webhook, then reports the duplicate on a second settle', async () => {
    const player = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });
    const { cookie, payment } = await reserveAndPay(player, offerId);
    const settle = () =>
      context.app.inject({
        method: 'POST',
        url: '/api/mock-provider/settle',
        headers: { cookie },
        payload: { paymentId: payment.id, outcome: 'succeeded' },
      });
    const first = await settle();
    expect(first.statusCode).toBe(200);
    expect(first.json<SettleResult>()).toEqual({
      delivered: true,
      webhook: { outcome: 'order_created', duplicate: false },
    });
    const second = await settle();
    expect(second.json<SettleResult>().webhook).toEqual({
      outcome: 'order_created',
      duplicate: true,
    });
    expect(await context.prisma.order.count({ where: { paymentId: payment.id } })).toBe(1);
    expect(await inventoryOf(context.prisma, offerId)).toEqual({
      stockTotal: 5,
      stockReserved: 0,
      stockSold: 1,
    });
  });

  it('only the payment owner may settle; others get 404', async () => {
    const owner = await createPlayer(context.prisma);
    const other = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });
    const { payment } = await reserveAndPay(owner, offerId);
    const response = await context.app.inject({
      method: 'POST',
      url: '/api/mock-provider/settle',
      headers: { cookie: sessionCookie(context.config, other.id) },
      payload: { paymentId: payment.id, outcome: 'succeeded' },
    });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'PAYMENT_NOT_FOUND' } });
    expect(await context.prisma.order.count({ where: { paymentId: payment.id } })).toBe(0);
  });

  it('answers 502 when the transport fails or the webhook is not 2xx; the payment stays pending', async () => {
    const failing = await createTestContext({
      start: T0,
      webhookTransport: () => ({
        post: () => Promise.reject(new Error('connection refused')),
      }),
    });
    const notOk = await createTestContext({
      start: T0,
      webhookTransport: () => ({
        post: () => Promise.resolve({ status: 500, body: { error: 'boom' } }),
      }),
    });
    try {
      for (const [label, ctx] of [
        ['transport failure', failing],
        ['non-2xx', notOk],
      ] as const) {
        const player = await createPlayer(ctx.prisma);
        const offerId = await createOffer(ctx.prisma, { opensAt: T0, stockTotal: 5 });
        const { cookie, payment } = await reserveAndPay(player, offerId, ctx.app);
        const response = await ctx.app.inject({
          method: 'POST',
          url: '/api/mock-provider/settle',
          headers: { cookie },
          payload: { paymentId: payment.id, outcome: 'succeeded' },
        });
        expect(response.statusCode, label).toBe(502);
        expect(response.json()).toMatchObject({ error: { code: 'PROVIDER_DELIVERY_FAILED' } });
        const after = await ctx.prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
        expect(after.status, label).toBe('pending');
      }
    } finally {
      await failing.app.close();
      await notOk.app.close();
    }
  });
});
