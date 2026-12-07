import type { FastifyBaseLogger } from 'fastify';

import type { ConfigService } from '../../shared/config/config.service.js';
import type { Clock } from '../../shared/core/clock.interface.js';
import type { IdGenerator } from '../../shared/core/id-generator.interface.js';
import type { Logger } from '../../shared/core/logger.interface.js';
import type { PrismaClient } from '../../shared/db/prisma.client.js';
import type { Controller } from '../../shared/http/app.types.js';
import type { SessionGuards } from '../../shared/http/session.js';

import {
  PaymentService,
  PurchaseService,
  SettlementService,
  WebhookService,
} from './application/index.js';
import {
  createCheckoutUnitOfWork,
  type FulfilmentFactory,
  HmacWebhookSigner,
  MockProviderAdapter,
  PrismaOrderRepository,
  PrismaPaymentRepository,
  PurchaseReadModel,
} from './infrastructure/index.js';
import {
  AdminOrderController,
  MockProviderController,
  PaymentController,
  PurchaseController,
  WebhookController,
} from './presentation/index.js';

export interface CheckoutModule {
  readonly controllers: readonly Controller[];
  readonly paymentService: PaymentService;
  readonly webhookService: WebhookService;
}

export interface CheckoutModuleDependencies {
  readonly prisma: PrismaClient;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly config: ConfigService;
  readonly guards: SessionGuards;
  // inventory's port, handed over by the composition root
  readonly fulfilmentFor: FulfilmentFactory;
  readonly log: FastifyBaseLogger;
  readonly logger: Logger;
}

export function createCheckoutModule(deps: CheckoutModuleDependencies): CheckoutModule {
  const { prisma, clock, ids, config, guards, fulfilmentFor, log, logger } = deps;
  const uow = createCheckoutUnitOfWork(prisma, fulfilmentFor, log);
  const payments = new PrismaPaymentRepository(prisma);
  const orders = new PrismaOrderRepository(prisma);
  const signer = new HmacWebhookSigner(config.get('WEBHOOK_SECRET'));
  const paymentService = new PaymentService({ clock, ids, uow, payments, orders, logger });
  const webhookService = new WebhookService({ clock, ids, uow, signer, logger });
  // The mock provider talks to this very process over loopback (docs/PLAN.md §5).
  const gateway = new MockProviderAdapter(
    signer,
    `http://127.0.0.1:${config.get('PORT')}/api/webhooks/payment`,
  );
  const settlementService = new SettlementService(payments, gateway);
  const purchaseService = new PurchaseService(new PurchaseReadModel(prisma));
  return {
    controllers: [
      new PaymentController(paymentService, guards),
      new WebhookController(webhookService),
      new MockProviderController(settlementService, guards),
      new PurchaseController(purchaseService, guards),
      new AdminOrderController(purchaseService, guards),
    ],
    paymentService,
    webhookService,
  };
}
