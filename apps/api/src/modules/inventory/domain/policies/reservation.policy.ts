import type { Reservation } from '../entities/reservation.entity.js';

const MINUTE_MS = 60_000;

// The window is fixed at creation and never extended (invariant 5).
export const expiryFor = (now: Date, ttlMinutes: number): Date =>
  new Date(now.getTime() + ttlMinutes * MINUTE_MS);

// Active in the database and still inside its window at the given time.
export const isLive = (reservation: Reservation, now: Date): boolean =>
  reservation.status === 'active' && reservation.expiresAt.getTime() > now.getTime();
