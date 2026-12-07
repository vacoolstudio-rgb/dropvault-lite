// What checkout needs from inventory, declared on the consumer side; inventory's implementation
// is structurally compatible and plugged in by the composition root.
export type ReleaseReason = 'cancelled' | 'expired';

export interface InspectedReservation {
  readonly id: string;
  readonly playerId: string;
  readonly offerId: string;
  readonly qty: number;
  readonly status: string;
  readonly expiresAt: Date;
  readonly priceMinor: number;
  readonly currency: string;
}

export interface ReservationFulfilment {
  lockAndInspect(reservationId: string): Promise<InspectedReservation | null>;
  convert(reservationId: string, now: Date): Promise<boolean>;
  release(reservationId: string, now: Date, reason: ReleaseReason): Promise<boolean>;
}
