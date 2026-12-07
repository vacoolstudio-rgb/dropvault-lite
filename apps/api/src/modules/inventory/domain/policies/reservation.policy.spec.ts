import { describe, expect, it } from 'vitest';

import type { Reservation } from '../entities/reservation.entity.js';

import { expiryFor, isLive } from './reservation.policy.js';

const base: Reservation = {
  id: '00000000-0000-0000-0000-000000000001',
  offerId: '00000000-0000-0000-0000-000000000002',
  playerId: '00000000-0000-0000-0000-000000000003',
  qty: 1,
  status: 'active',
  expiresAt: new Date('2026-12-07T10:05:00.000Z'),
  createdAt: new Date('2026-12-07T10:00:00.000Z'),
};

describe('reservation policy', () => {
  it('computes the expiry from the clock and the ttl', () => {
    expect(expiryFor(new Date('2026-12-07T10:00:00.000Z'), 5).toISOString()).toBe(
      '2026-12-07T10:05:00.000Z',
    );
  });

  it('is live only while active and before expiry', () => {
    expect(isLive(base, new Date('2026-12-07T10:04:59.999Z'))).toBe(true);
    expect(isLive(base, new Date('2026-12-07T10:05:00.000Z'))).toBe(false);
    expect(isLive({ ...base, status: 'expired' }, new Date('2026-12-07T10:00:00.000Z'))).toBe(
      false,
    );
  });
});
