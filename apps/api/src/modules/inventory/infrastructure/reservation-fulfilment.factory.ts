import type { Db } from '../../../shared/db/prisma.client.js';
import type { ReservationFulfilment } from '../application/index.js';

import { PrismaReservationFulfilment } from './repositories/reservation-fulfilment.repository.js';

// Handed to checkout by the composition root; checkout calls it with its own transaction handle.
export const reservationFulfilmentFor = (db: Db): ReservationFulfilment =>
  new PrismaReservationFulfilment(db);
