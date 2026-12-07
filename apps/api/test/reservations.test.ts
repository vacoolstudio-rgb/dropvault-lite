import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  createOffer,
  createPlayer,
  createPlayers,
  inventoryOf,
  sessionCookie,
} from './helpers/fixtures.js';
import { createTestContext, type TestContext } from './helpers/test-app.js';

const T0 = new Date('2026-12-07T10:00:00.000Z');
const MINUTE = 60_000;

async function statusOf(response: Promise<{ statusCode: number }>): Promise<number> {
  const resolved = await response;
  return resolved.statusCode;
}

describe('inventory: reservations', () => {
  let context: TestContext;

  const reserve = (cookie: string, offerId: string, qty: number) =>
    context.app.inject({
      method: 'POST',
      url: '/api/reservations',
      headers: { cookie },
      payload: { offerId, qty },
    });

  beforeAll(async () => {
    context = await createTestContext(T0);
  });

  afterAll(async () => {
    await context.app.close();
  });

  it('R5: reserves 1-3 units for the configured window', async () => {
    const player = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, {
      opensAt: new Date(T0.getTime() - MINUTE),
      stockTotal: 10,
    });
    const response = await reserve(sessionCookie(context.config, player.id), offerId, 3);
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      offerId,
      qty: 3,
      status: 'active',
      expiresAt: new Date(T0.getTime() + 5 * MINUTE).toISOString(),
      createdAt: T0.toISOString(),
    });
    expect(await inventoryOf(context.prisma, offerId)).toEqual({
      stockTotal: 10,
      stockReserved: 3,
      stockSold: 0,
    });
  });

  it('rejects qty outside 1-3 and an unknown offer', async () => {
    const player = await createPlayer(context.prisma);
    const cookie = sessionCookie(context.config, player.id);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 10 });
    expect(await statusOf(reserve(cookie, offerId, 4))).toBe(400);
    expect(await statusOf(reserve(cookie, offerId, 0))).toBe(400);
    const unknown = await reserve(cookie, '00000000-0000-0000-0000-000000000000', 1);
    expect(unknown.statusCode).toBe(404);
    expect(unknown.json()).toMatchObject({ error: { code: 'OFFER_NOT_FOUND' } });
    const anonymous = await context.app.inject({
      method: 'POST',
      url: '/api/reservations',
      payload: { offerId, qty: 1 },
    });
    expect(anonymous.statusCode).toBe(401);
  });

  it('R3: a drop cannot be reserved before it opens', async () => {
    const player = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, {
      opensAt: new Date(T0.getTime() + 10 * MINUTE),
      stockTotal: 10,
    });
    const response = await reserve(sessionCookie(context.config, player.id), offerId, 1);
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: { code: 'OFFER_NOT_OPEN' } });
    expect(await inventoryOf(context.prisma, offerId)).toMatchObject({ stockReserved: 0 });
    // the refusal happens before the INSERT: no dead tuple in reservations
    expect(await context.prisma.reservation.count({ where: { offerId } })).toBe(0);
  });

  it('R8: one active reservation per player and offer; GET /api/me/reservations shows the live one', async () => {
    const player = await createPlayer(context.prisma);
    const cookie = sessionCookie(context.config, player.id);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 10 });
    const first = await reserve(cookie, offerId, 2);
    expect(first.statusCode).toBe(201);
    const second = await reserve(cookie, offerId, 1);
    expect(second.statusCode).toBe(409);
    expect(second.json()).toMatchObject({ error: { code: 'ALREADY_RESERVED' } });
    expect(await inventoryOf(context.prisma, offerId)).toMatchObject({ stockReserved: 2 });

    const mine = await context.app.inject({
      method: 'GET',
      url: '/api/me/reservations',
      headers: { cookie },
    });
    expect(mine.statusCode).toBe(200);
    expect(mine.json()).toEqual({ items: [first.json()] });

    const byId = await context.app.inject({
      method: 'GET',
      url: `/api/reservations/${first.json<{ id: string }>().id}`,
      headers: { cookie },
    });
    expect(byId.statusCode).toBe(200);
    expect(byId.json()).toEqual(first.json());
  });

  it('R17: another player cannot read my reservation', async () => {
    const owner = await createPlayer(context.prisma);
    const other = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 10 });
    const created = await reserve(sessionCookie(context.config, owner.id), offerId, 1);
    const response = await context.app.inject({
      method: 'GET',
      url: `/api/reservations/${created.json<{ id: string }>().id}`,
      headers: { cookie: sessionCookie(context.config, other.id) },
    });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'RESERVATION_NOT_FOUND' } });
  });

  it('R21: the per-player limit is enforced inside the reservation transaction', async () => {
    const player = await createPlayer(context.prisma);
    const cookie = sessionCookie(context.config, player.id);
    const offerId = await createOffer(context.prisma, {
      opensAt: T0,
      stockTotal: 10,
      perPlayerLimit: 2,
    });
    const tooMany = await reserve(cookie, offerId, 3);
    expect(tooMany.statusCode).toBe(409);
    expect(tooMany.json()).toMatchObject({ error: { code: 'PLAYER_LIMIT_EXCEEDED' } });
    expect(await inventoryOf(context.prisma, offerId)).toMatchObject({ stockReserved: 0 });
    expect(await context.prisma.reservation.count({ where: { offerId } })).toBe(0);
    expect(await statusOf(reserve(cookie, offerId, 2))).toBe(201);
    expect(await inventoryOf(context.prisma, offerId)).toMatchObject({ stockReserved: 2 });
  });

  it('R7: an expired reservation returns its units through releaseExpired and a new reservation passes', async () => {
    const alice = await createPlayer(context.prisma);
    const bob = await createPlayer(context.prisma);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 3 });
    const aliceCookie = sessionCookie(context.config, alice.id);
    const held = await reserve(aliceCookie, offerId, 2);
    expect(held.statusCode).toBe(201);

    // Still inside the window: bob cannot get 2 of the remaining 1, and nothing is released.
    const bobCookie = sessionCookie(context.config, bob.id);
    expect(await statusOf(reserve(bobCookie, offerId, 2))).toBe(409);
    expect(await inventoryOf(context.prisma, offerId)).toMatchObject({ stockReserved: 2 });

    context.clock.advance(5 * MINUTE + 1);
    // The retry path releases alice's expired reservation for this offer and bob gets his units.
    const bobReservation = await reserve(bobCookie, offerId, 2);
    expect(bobReservation.statusCode).toBe(201);
    expect(await inventoryOf(context.prisma, offerId)).toEqual({
      stockTotal: 3,
      stockReserved: 2,
      stockSold: 0,
    });
    const aliceRow = await context.prisma.reservation.findUniqueOrThrow({
      where: { id: held.json<{ id: string }>().id },
    });
    expect(aliceRow.status).toBe('expired');
    const mine = await context.app.inject({
      method: 'GET',
      url: '/api/me/reservations',
      headers: { cookie: aliceCookie },
    });
    expect(mine.json()).toEqual({ items: [] });
    // Alice may reserve again after expiry; no extension ever happened.
    expect(await statusOf(reserve(aliceCookie, offerId, 1))).toBe(201);
    expect(await inventoryOf(context.prisma, offerId)).toMatchObject({ stockReserved: 3 });
  });

  it('R7: the sweeper entry point releases across all offers', async () => {
    const player = await createPlayer(context.prisma);
    const cookie = sessionCookie(context.config, player.id);
    const offerA = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });
    const offerB = await createOffer(context.prisma, { opensAt: T0, stockTotal: 5 });
    expect(await statusOf(reserve(cookie, offerA, 2))).toBe(201);
    expect(await statusOf(reserve(cookie, offerB, 3))).toBe(201);
    context.clock.advance(5 * MINUTE + 1);
    const released = await context.modules.inventory.reservationService.releaseExpired();
    expect(released).toBeGreaterThanOrEqual(5);
    expect(await inventoryOf(context.prisma, offerA)).toMatchObject({ stockReserved: 0 });
    expect(await inventoryOf(context.prisma, offerB)).toMatchObject({ stockReserved: 0 });
  });

  it('R18: 200 parallel reservations on 20 units give exactly 20 successes', async () => {
    const players = await createPlayers(context.prisma, 200);
    const offerId = await createOffer(context.prisma, { opensAt: T0, stockTotal: 20 });
    const responses = await Promise.all(
      players.map((player) => reserve(sessionCookie(context.config, player.id), offerId, 1)),
    );
    const statuses = responses.map((response) => response.statusCode);
    expect(statuses.filter((status) => status === 201)).toHaveLength(20);
    expect(statuses.filter((status) => status === 409)).toHaveLength(180);
    for (const response of responses) {
      if (response.statusCode === 409)
        expect(response.json()).toMatchObject({ error: { code: 'SOLD_OUT' } });
    }
    const inventory = await inventoryOf(context.prisma, offerId);
    expect(inventory).toEqual({ stockTotal: 20, stockReserved: 20, stockSold: 0 });
    expect(await context.prisma.reservation.count({ where: { offerId, status: 'active' } })).toBe(
      20,
    );
  });
});
