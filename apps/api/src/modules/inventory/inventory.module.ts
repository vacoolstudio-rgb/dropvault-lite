import type { FastifyBaseLogger } from 'fastify';

import type { ConfigService } from '../../shared/config/config.service.js';
import type { Clock } from '../../shared/core/clock.interface.js';
import type { IdGenerator } from '../../shared/core/id-generator.interface.js';
import type { Logger } from '../../shared/core/logger.interface.js';
import type { Db, PrismaClient } from '../../shared/db/prisma.client.js';
import type { Controller } from '../../shared/http/app.types.js';
import type { QuietRoutes } from '../../shared/http/route-log-level.js';
import type { SessionGuards } from '../../shared/http/session.js';

import { type ReservationFulfilment, ReservationService } from './application/index.js';
import {
  createInventoryUnitOfWork,
  ExpiryScheduler,
  PrismaReservationRepository,
  reservationFulfilmentFor,
} from './infrastructure/index.js';
import { ReservationController } from './presentation/index.js';

export interface InventoryModule {
  readonly controllers: readonly Controller[];
  readonly reservationService: ReservationService;
  readonly scheduler: ExpiryScheduler;
  // Port for checkout: inventory's SQL over its own tables, run inside checkout's transaction.
  readonly fulfilmentFor: (db: Db) => ReservationFulfilment;
}

export interface InventoryModuleDependencies {
  readonly prisma: PrismaClient;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly config: ConfigService;
  readonly guards: SessionGuards;
  readonly log: FastifyBaseLogger;
  readonly logger: Logger;
  readonly quietLogLevel: QuietRoutes['quietLogLevel'];
}

export function createInventoryModule({
  prisma,
  clock,
  ids,
  config,
  guards,
  log,
  logger,
  quietLogLevel,
}: InventoryModuleDependencies): InventoryModule {
  const reservationService = new ReservationService({
    clock,
    ids,
    uow: createInventoryUnitOfWork(prisma, log),
    repository: new PrismaReservationRepository(prisma),
    ttlMinutes: config.get('RESERVATION_TTL_MINUTES'),
    logger,
  });
  const scheduler = new ExpiryScheduler(
    () => reservationService.releaseExpired(undefined, 'sweep'),
    config.get('SWEEP_INTERVAL_SECONDS') * 1000,
  );
  return {
    controllers: [new ReservationController(reservationService, guards, { quietLogLevel })],
    reservationService,
    scheduler,
    fulfilmentFor: reservationFulfilmentFor,
  };
}
