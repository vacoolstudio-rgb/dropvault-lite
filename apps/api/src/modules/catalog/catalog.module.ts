import { InMemoryTtlCache } from '../../shared/cache/in-memory-ttl.cache.js';
import type { Clock } from '../../shared/core/clock.interface.js';
import type { IdGenerator } from '../../shared/core/id-generator.interface.js';
import type { Logger } from '../../shared/core/logger.interface.js';
import type { PrismaClient } from '../../shared/db/prisma.client.js';
import type { Controller } from '../../shared/http/app.types.js';
import type { QuietRoutes } from '../../shared/http/route-log-level.js';
import type { SessionGuards } from '../../shared/http/session.js';

import { CatalogService } from './application/index.js';
import {
  OfferListReadModel,
  PrismaGameRepository,
  PrismaOfferRepository,
} from './infrastructure/index.js';
import { AdminOfferController, OfferController } from './presentation/index.js';

export interface CatalogModule {
  readonly controllers: readonly Controller[];
  readonly catalogService: CatalogService;
}

export interface CatalogModuleDependencies {
  readonly prisma: PrismaClient;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly guards: SessionGuards;
  readonly logger: Logger;
  readonly quietLogLevel: QuietRoutes['quietLogLevel'];
}

const GAMES_CACHE_TTL_MS = 60_000;

export function createCatalogModule({
  prisma,
  clock,
  ids,
  guards,
  logger,
  quietLogLevel,
}: CatalogModuleDependencies): CatalogModule {
  const catalogService = new CatalogService({
    clock,
    ids,
    offers: new PrismaOfferRepository(prisma),
    offerList: new OfferListReadModel(prisma),
    games: new PrismaGameRepository(prisma),
    gamesCache: new InMemoryTtlCache(clock, { ttlMs: GAMES_CACHE_TTL_MS, maxEntries: 1 }),
    logger,
  });
  return {
    controllers: [
      new OfferController(catalogService, { quietLogLevel }),
      new AdminOfferController(catalogService, guards),
    ],
    catalogService,
  };
}
