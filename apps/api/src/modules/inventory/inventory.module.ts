import type { ConfigService } from '../../shared/config/config.service.js';
import type { Clock } from '../../shared/core/clock.interface.js';
import type { PrismaClient } from '../../shared/db/prisma.client.js';
import { UnitOfWork } from '../../shared/db/unit-of-work.js';
import type { Controller } from '../../shared/http/app.types.js';
import type { SessionGuards } from '../../shared/http/session.js';

import { ReservationService } from './application/index.js';
import {
  ExpiryScheduler,
  PrismaReservationRepository,
  reservationRepositoryFactory,
} from './infrastructure/index.js';
import { ReservationController } from './presentation/index.js';

export interface InventoryModule {
  readonly controllers: readonly Controller[];
  readonly reservationService: ReservationService;
  readonly scheduler: ExpiryScheduler;
}

export interface InventoryModuleDependencies {
  readonly prisma: PrismaClient;
  readonly clock: Clock;
  readonly config: ConfigService;
  readonly guards: SessionGuards;
}

export function createInventoryModule({
  prisma,
  clock,
  config,
  guards,
}: InventoryModuleDependencies): InventoryModule {
  const reservationService = new ReservationService({
    clock,
    uow: new UnitOfWork(prisma),
    repositoryFor: reservationRepositoryFactory,
    repository: new PrismaReservationRepository(prisma),
    ttlMinutes: config.get('RESERVATION_TTL_MINUTES'),
  });
  const scheduler = new ExpiryScheduler(
    () => reservationService.releaseExpired(),
    config.get('SWEEP_INTERVAL_SECONDS') * 1000,
  );
  return {
    controllers: [new ReservationController(reservationService, guards)],
    reservationService,
    scheduler,
  };
}
