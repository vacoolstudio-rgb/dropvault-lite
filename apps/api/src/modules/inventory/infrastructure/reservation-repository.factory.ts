import type { Db } from '../../../shared/db/prisma.client.js';
import type { ReservationRepositoryFactory } from '../application/index.js';

import { PrismaReservationRepository } from './repositories/reservation.repository.js';

export const reservationRepositoryFactory: ReservationRepositoryFactory = (tx: Db) =>
  new PrismaReservationRepository(tx);
