import type { ReservationStatus } from '@dropvault/contracts';

export interface Reservation {
  readonly id: string;
  readonly offerId: string;
  readonly playerId: string;
  readonly qty: number;
  readonly status: ReservationStatus;
  readonly expiresAt: Date;
  readonly createdAt: Date;
}
