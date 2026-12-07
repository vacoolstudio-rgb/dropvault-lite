import type { PaymentView, ReservationView, WebhookEvent } from '@dropvault/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  createOffer,
  createPlayer,
  inventoryOf,
  sessionCookie,
  type TestPlayer,
} from './helpers/fixtures.js';
import { createTestContext, type TestContext } from './helpers/test-app.js';
import { deliverWebhook } from './helpers/webhook.js';

const T0 = new Date('2026-12-07T12:00:00.000Z');
const MINUTE = 60_000;

const event = (paymentId: string, status: 'succeeded' | 'failed', suffix = ''): WebhookEvent => ({
  eventId: `evt_${paymentId}_${status}${suffix}`,
  paymentId,
  status,
});

describe('checkout: payments and webhook', () => {
  let context: TestContext;

  const cookieOf = (player: TestPlayer) => sessionCookie(context.config, player.id);

  async function reserveAndPay(player: TestPlayer, offerId: string, qty: number) {
    const cookie = cookieOf(player);
    const reserved = await context.app.inject({
      method: 'POST',
      url: '/api/reservations',
      headers: { cookie },
      payload: { offerId, qty },
    });
    expect(reserved.statusCode).toBe(201);
    const reservation = reserved.json<ReservationView>();
    const paid = await context.app.inject({
      method: 'POST',
      url: '/api/payments',
      headers: { cookie },
      payload: { reservationId: reservation.id },
    });
    expect(paid.statusCode).toBe(201);
    return { cookie, reservation, payment: paid.json<PaymentView>() };
  }

  const getPayment = (cookie: string, id: string) =>
    context.app.inject({ method: 'GET', url: `/api/payments/${id}`, headers: { cookie } });

  beforeAll(async () => {
    context = await createTestContext(T0);
  });

  afterAll(async () => {
    await context.app.close();
  });

  it('R9: creates one pending payment per reservation, priced from the offer; repeat returns the same payment', async () => {
    const player = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, {
      opensAt: T0,
      stockTotal: 5,
      priceMinor: 1250,
    });
    const { cookie, reservation, payment } = await reserveAndPay(player, offerId, 2);
    expect(payment).toMatchObject({
      reservationId: reservation.id,
      offerId,
      qty: 2,
      amountMinor: 2500,
      currency: 'USD',
      status: 'pending',
    });
    expect(payment.orderId).toBeUndefined();

    const again = await context.app.inject({
      method: 'POST',
      url: '/api/payments',
      headers: { cookie },
      payload: { reservationId: reservation.id },
    });
    // the idempotent repeat is a 200, the first creation a 201
    expect(again.statusCode).toBe(200);
    expect(again.json<PaymentView>().id).toBe(payment.id);
    expect(await context.prisma.payment.count({ where: { reservationId: reservation.id } })).toBe(
      1,
    );

    const fetched = await getPayment(cookie, payment.id);
    expect(fetched.statusCode).toBe(200);
    expect(fetched.json()).toEqual(payment);
  });

  it('R9: two parallel payment requests for one reservation converge on one payment (201 + 200)', async () => {
    const player = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });
    const cookie = cookieOf(player);
    const reserved = await context.app.inject({
      method: 'POST',
      url: '/api/reservations',
      headers: { cookie },
      payload: { offerId, qty: 1 },
    });
    const reservationId = reserved.json<ReservationView>().id;
    const [first, second] = await Promise.all([
      context.app.inject({
        method: 'POST',
        url: '/api/payments',
        headers: { cookie },
        payload: { reservationId },
      }),
      context.app.inject({
        method: 'POST',
        url: '/api/payments',
        headers: { cookie },
        payload: { reservationId },
      }),
    ]);
    expect([first.statusCode, second.statusCode].toSorted((a, b) => a - b)).toEqual([200, 201]);
    expect(first.json<PaymentView>().id).toBe(second.json<PaymentView>().id);
    expect(await context.prisma.payment.count({ where: { reservationId } })).toBe(1);
  });

  it('R9/R17: no payment for a reservation that is expired or owned by someone else', async () => {
    const owner = await createPlayer(context.prisma);
    const other = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });
    const reserved = await context.app.inject({
      method: 'POST',
      url: '/api/reservations',
      headers: { cookie: cookieOf(owner) },
      payload: { offerId, qty: 1 },
    });
    const reservationId = reserved.json<ReservationView>().id;

    const foreign = await context.app.inject({
      method: 'POST',
      url: '/api/payments',
      headers: { cookie: cookieOf(other) },
      payload: { reservationId },
    });
    expect(foreign.statusCode).toBe(404);

    context.clock.advance(5 * MINUTE + 1);
    const late = await context.app.inject({
      method: 'POST',
      url: '/api/payments',
      headers: { cookie: cookieOf(owner) },
      payload: { reservationId },
    });
    expect(late.statusCode).toBe(409);
    expect(late.json()).toMatchObject({ error: { code: 'RESERVATION_NOT_ACTIVE' } });
    context.clock.set(T0);
  });

  it('R11/R12: a succeeded webhook creates exactly one order, even when delivered twice', async () => {
    const player = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });
    const { cookie, reservation, payment } = await reserveAndPay(player, offerId, 2);

    const first = await deliverWebhook(context.app, context.config, event(payment.id, 'succeeded'));
    expect(first.statusCode).toBe(200);
    expect(first.json()).toEqual({ outcome: 'order_created', duplicate: false });
    expect(await inventoryOf(context.prisma, offerId)).toEqual({
      stockTotal: 5,
      stockReserved: 0,
      stockSold: 2,
    });

    const second = await deliverWebhook(
      context.app,
      context.config,
      event(payment.id, 'succeeded'),
    );
    expect(second.statusCode).toBe(200);
    expect(second.json()).toEqual({ outcome: 'order_created', duplicate: true });
    expect(await context.prisma.order.count({ where: { paymentId: payment.id } })).toBe(1);
    expect(await inventoryOf(context.prisma, offerId)).toEqual({
      stockTotal: 5,
      stockReserved: 0,
      stockSold: 2,
    });

    const confirmed = await getPayment(cookie, payment.id);
    expect(confirmed.json()).toMatchObject({ status: 'succeeded' });
    expect(confirmed.json<PaymentView>().orderId).toBeDefined();
    const row = await context.prisma.reservation.findUniqueOrThrow({
      where: { id: reservation.id },
    });
    expect(row.status).toBe('converted');

    // A different event about an already settled payment is recorded and ignored.
    const stray = await deliverWebhook(context.app, context.config, event(payment.id, 'failed'));
    expect(stray.json()).toEqual({ outcome: 'ignored', duplicate: false });
    expect(await inventoryOf(context.prisma, offerId)).toMatchObject({ stockSold: 2 });
  });

  it('R13: a succeeded webhook after the window ends creates no order and marks refund_required', async () => {
    const player = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });
    const { cookie, reservation, payment } = await reserveAndPay(player, offerId, 3);
    context.clock.advance(5 * MINUTE + 1);

    const late = await deliverWebhook(context.app, context.config, event(payment.id, 'succeeded'));
    expect(late.statusCode).toBe(200);
    expect(late.json()).toEqual({ outcome: 'refund_required', duplicate: false });
    expect(await context.prisma.order.count({ where: { paymentId: payment.id } })).toBe(0);
    expect(await inventoryOf(context.prisma, offerId)).toEqual({
      stockTotal: 5,
      stockReserved: 0,
      stockSold: 0,
    });
    const view = await getPayment(cookie, payment.id);
    expect(view.json()).toMatchObject({ status: 'refund_required' });
    const row = await context.prisma.reservation.findUniqueOrThrow({
      where: { id: reservation.id },
    });
    expect(row.status).toBe('expired');
    context.clock.set(T0);
  });

  it('R14: a failed webhook cancels the reservation and returns the units at once', async () => {
    const player = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });
    const { cookie, reservation, payment } = await reserveAndPay(player, offerId, 2);
    const failed = await deliverWebhook(context.app, context.config, event(payment.id, 'failed'));
    expect(failed.json()).toEqual({ outcome: 'failed', duplicate: false });
    expect(await inventoryOf(context.prisma, offerId)).toEqual({
      stockTotal: 5,
      stockReserved: 0,
      stockSold: 0,
    });
    const view = await getPayment(cookie, payment.id);
    expect(view.json()).toMatchObject({ status: 'failed' });
    const row = await context.prisma.reservation.findUniqueOrThrow({
      where: { id: reservation.id },
    });
    expect(row.status).toBe('cancelled');
  });

  it('rejects a bad or missing signature with 401 and an unknown payment with 404, writing nothing to the inbox', async () => {
    const player = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });
    const { payment } = await reserveAndPay(player, offerId, 1);
    const inboxBefore = await context.prisma.webhookInbox.count();

    const forgedEvent = event(payment.id, 'succeeded', '_forged');
    const badSignature = await deliverWebhook(context.app, context.config, forgedEvent, 'deadbeef');
    expect(badSignature.statusCode).toBe(401);
    expect(badSignature.json()).toMatchObject({ error: { code: 'INVALID_SIGNATURE' } });

    const noHeader = await context.app.inject({
      method: 'POST',
      url: '/api/webhooks/payment',
      payload: forgedEvent,
    });
    expect(noHeader.statusCode).toBe(401);

    const unknownEvent = event('00000000-0000-0000-0000-000000000000', 'succeeded');
    const unknownPayment = await deliverWebhook(context.app, context.config, unknownEvent);
    expect(unknownPayment.statusCode).toBe(404);
    expect(unknownPayment.json()).toMatchObject({ error: { code: 'PAYMENT_NOT_FOUND' } });

    expect(await context.prisma.webhookInbox.count()).toBe(inboxBefore);
  });

  it('answers 400 to a webhook with a broken JSON body', async () => {
    const response = await context.app.inject({
      method: 'POST',
      url: '/api/webhooks/payment',
      headers: { 'content-type': 'application/json', 'x-signature': 'deadbeef' },
      payload: '{"eventId": ',
    });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      error: { code: 'VALIDATION_ERROR', message: 'Malformed request' },
    });
  });

  it('refuses an event id reused for another payment with 409 WEBHOOK_EVENT_MISMATCH', async () => {
    const player = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });
    const first = await reserveAndPay(player, offerId, 1);
    const other = await createPlayer(context.prisma);
    const second = await reserveAndPay(other, offerId, 1);
    const shared: WebhookEvent = {
      eventId: `evt_shared_${first.payment.id}`,
      paymentId: first.payment.id,
      status: 'succeeded',
    };
    const original = await deliverWebhook(context.app, context.config, shared);
    expect(original.statusCode).toBe(200);

    const reused = await deliverWebhook(context.app, context.config, {
      ...shared,
      paymentId: second.payment.id,
    });
    expect(reused.statusCode).toBe(409);
    expect(reused.json()).toMatchObject({ error: { code: 'WEBHOOK_EVENT_MISMATCH' } });
    const untouched = await getPayment(second.cookie, second.payment.id);
    expect(untouched.json()).toMatchObject({ status: 'pending' });
    expect(await context.prisma.order.count({ where: { paymentId: second.payment.id } })).toBe(0);
  });

  it('T1: the same event delivered twice in parallel creates one order and reports exactly one duplicate', async () => {
    const player = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });
    const { payment } = await reserveAndPay(player, offerId, 2);
    const webhook = event(payment.id, 'succeeded');
    const responses = await Promise.all([
      deliverWebhook(context.app, context.config, webhook),
      deliverWebhook(context.app, context.config, webhook),
    ]);
    expect(responses.map((response) => response.statusCode)).toEqual([200, 200]);
    const duplicates = responses.map(
      (response) => response.json<{ duplicate: boolean }>().duplicate,
    );
    expect(duplicates.filter(Boolean)).toHaveLength(1);
    expect(await context.prisma.order.count({ where: { paymentId: payment.id } })).toBe(1);
    expect(await inventoryOf(context.prisma, offerId)).toEqual({
      stockTotal: 5,
      stockReserved: 0,
      stockSold: 2,
    });
  });

  it('R17: another player cannot read my payment', async () => {
    const owner = await createPlayer(context.prisma);
    const other = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });
    const { payment } = await reserveAndPay(owner, offerId, 1);
    const response = await getPayment(cookieOf(other), payment.id);
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'PAYMENT_NOT_FOUND' } });
  });

  it('R21: converted units count towards the per-player limit', async () => {
    const player = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, {
      opensAt: T0,
      stockTotal: 10,
      perPlayerLimit: 2,
    });
    const { cookie, payment } = await reserveAndPay(player, offerId, 2);
    await deliverWebhook(context.app, context.config, event(payment.id, 'succeeded'));
    const more = await context.app.inject({
      method: 'POST',
      url: '/api/reservations',
      headers: { cookie },
      payload: { offerId, qty: 1 },
    });
    expect(more.statusCode).toBe(409);
    expect(more.json()).toMatchObject({ error: { code: 'PLAYER_LIMIT_EXCEEDED' } });
  });

  it('R19: with a controlled clock an unpaid reservation expires and returns its units; a webhook delivered twice gives one order', async () => {
    const alice = await createPlayer(context.prisma);
    const bob = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });

    // 1. alice reserves 2 and never pays.
    const unpaid = await context.app.inject({
      method: 'POST',
      url: '/api/reservations',
      headers: { cookie: cookieOf(alice) },
      payload: { offerId, qty: 2 },
    });
    expect(unpaid.statusCode).toBe(201);
    expect(await inventoryOf(context.prisma, offerId)).toMatchObject({ stockReserved: 2 });

    // 2. the window passes; the sweeper entry point returns the units, no real waiting.
    context.clock.advance(5 * MINUTE + 1);
    expect(
      await context.modules.inventory.reservationService.releaseExpired(),
    ).toBeGreaterThanOrEqual(2);
    expect(await inventoryOf(context.prisma, offerId)).toEqual({
      stockTotal: 5,
      stockReserved: 0,
      stockSold: 0,
    });
    const expired = await context.prisma.reservation.findUniqueOrThrow({
      where: { id: unpaid.json<ReservationView>().id },
    });
    expect(expired.status).toBe('expired');

    // 3. bob reserves and pays; the provider's webhook arrives twice.
    const { payment } = await reserveAndPay(bob, offerId, 1);
    const webhook = event(payment.id, 'succeeded');
    const first = await deliverWebhook(context.app, context.config, webhook);
    const second = await deliverWebhook(context.app, context.config, webhook);
    expect(first.json()).toEqual({ outcome: 'order_created', duplicate: false });
    expect(second.json()).toEqual({ outcome: 'order_created', duplicate: true });
    expect(await context.prisma.order.count({ where: { playerId: bob.id, offerId } })).toBe(1);
    expect(await inventoryOf(context.prisma, offerId)).toEqual({
      stockTotal: 5,
      stockReserved: 0,
      stockSold: 1,
    });
    context.clock.set(T0);
  });
});
