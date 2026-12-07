import type { ReservationList, ReservationView } from '@dropvault/contracts';

import type { Reservation } from '../../domain/index.js';

export const toReservationView = (reservation: Reservation): ReservationView => ({
  id: reservation.id,
  offerId: reservation.offerId,
  qty: reservation.qty,
  status: reservation.status,
  expiresAt: reservation.expiresAt.toISOString(),
  createdAt: reservation.createdAt.toISOString(),
});

export const toReservationList = (reservations: readonly Reservation[]): ReservationList => ({
  items: reservations.map((reservation) => toReservationView(reservation)),
});
