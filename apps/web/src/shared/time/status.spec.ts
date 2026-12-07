import type { ReservationView } from '@dropvault/contracts';
import { describe, expect, it } from 'vitest';

import { liveReservationFor, offerStatus, reservationStatus } from './status.js';

const at = (iso: string): number => Date.parse(iso);
const reservation: ReservationView = {
  id: '00000000-0000-4000-8000-000000000001',
  offerId: '00000000-0000-4000-8000-000000000002',
  qty: 1,
  status: 'active',
  expiresAt: '2026-12-07T10:05:00.000Z',
  createdAt: '2026-12-07T10:00:00.000Z',
};

describe('status rules', () => {
  it('offer: upcoming until the opening second, then live or sold out', () => {
    const offer = { opensAt: '2026-12-07T10:00:00.000Z', available: 3 };
    expect(offerStatus(offer, at('2026-12-07T09:59:59.000Z'))).toBe('upcoming');
    expect(offerStatus(offer, at('2026-12-07T10:00:00.000Z'))).toBe('live');
    expect(offerStatus({ ...offer, available: 0 }, at('2026-12-07T10:00:00.000Z'))).toBe(
      'sold_out',
    );
  });

  it('reservation: active until the expiry second, never after a server-side status change', () => {
    expect(reservationStatus(reservation, at('2026-12-07T10:04:59.000Z'))).toBe('active');
    expect(reservationStatus(reservation, at('2026-12-07T10:05:00.000Z'))).toBe('expired');
    expect(
      reservationStatus({ ...reservation, status: 'converted' }, at('2026-12-07T10:00:00.000Z')),
    ).toBe('expired');
  });

  it('picks the live reservation of one offer', () => {
    const other = { ...reservation, id: '00000000-0000-4000-8000-000000000009', offerId: 'x' };
    expect(
      liveReservationFor([other, reservation], reservation.offerId, at('2026-12-07T10:01:00.000Z')),
    ).toBe(reservation);
    expect(
      liveReservationFor([other, reservation], reservation.offerId, at('2026-12-07T10:06:00.000Z')),
    ).toBeUndefined();
  });
});
