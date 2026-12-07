// The port inventory offers to checkout: convert or release a reservation inside the caller's
// transaction, in the lock order reservations -> offer_inventory. Checkout declares the same
// shape on its side; the composition root plugs inventory's implementation in.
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
  // FOR UPDATE on the reservation row, joined with the offer price.
  lockAndInspect(reservationId: string): Promise<InspectedReservation | null>;
  // active and inside its window -> converted, units move from reserved to sold; false otherwise.
  convert(reservationId: string, now: Date): Promise<boolean>;
  // active -> reason, units return to stock; false when nothing was active (sweeper got there).
  release(reservationId: string, now: Date, reason: ReleaseReason): Promise<boolean>;
}
