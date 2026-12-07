import type { OfferView, ReservationView } from '@dropvault/contracts';
import { useSyncExternalStore } from 'react';

import { serverNow, subscribeToTicks } from './server-clock.js';

export type OfferStatus = 'upcoming' | 'live' | 'sold_out';
export type ReservationStatus = 'active' | 'expired';

// Computed on the client exactly as the server does, from opensAt / expiresAt and the server clock.
export const offerStatus = (
  offer: Pick<OfferView, 'opensAt' | 'available'>,
  serverNowMs: number,
): OfferStatus => {
  if (Date.parse(offer.opensAt) > serverNowMs) return 'upcoming';
  return offer.available > 0 ? 'live' : 'sold_out';
};

export const reservationStatus = (
  reservation: Pick<ReservationView, 'status' | 'expiresAt'>,
  serverNowMs: number,
): ReservationStatus =>
  reservation.status === 'active' && Date.parse(reservation.expiresAt) > serverNowMs
    ? 'active'
    : 'expired';

export const liveReservationFor = (
  items: readonly ReservationView[],
  offerId: string,
  serverNowMs: number,
): ReservationView | undefined =>
  items.find(
    (reservation) =>
      reservation.offerId === offerId && reservationStatus(reservation, serverNowMs) === 'active',
  );

// Boundary subscriptions: the component re-renders once, when the answer changes.
export function useOfferStatus(opensAt: string, available: number): OfferStatus {
  const snapshot = (): OfferStatus => offerStatus({ opensAt, available }, serverNow());
  return useSyncExternalStore(subscribeToTicks, snapshot, snapshot);
}

export function useReservationStatus(
  status: ReservationView['status'],
  expiresAt: string,
): ReservationStatus {
  const snapshot = (): ReservationStatus => reservationStatus({ status, expiresAt }, serverNow());
  return useSyncExternalStore(subscribeToTicks, snapshot, snapshot);
}
