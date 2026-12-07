import type { ConfigService } from '../../shared/config/config.service.js';
import type { Clock } from '../../shared/core/clock.interface.js';
import type { PrismaClient } from '../../shared/db/prisma.client.js';
import { UnitOfWork } from '../../shared/db/unit-of-work.js';
import type { Controller } from '../../shared/http/app.types.js';
import type { SessionGuards } from '../../shared/http/session.js';

import {
  PaymentService,
  PurchaseService,
  SettlementService,
  WebhookService,
} from './application/index.js';
import {
  HmacWebhookSigner,
  MockProviderAdapter,
  paymentRepositoryFactory,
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
  readonly config: ConfigService;
  readonly guards: SessionGuards;
}

export function createCheckoutModule({
  prisma,
  clock,
  config,
  guards,
}: CheckoutModuleDependencies): CheckoutModule {
  const uow = new UnitOfWork(prisma);
  const repository = new PrismaPaymentRepository(prisma);
  const signer = new HmacWebhookSigner(config.get('WEBHOOK_SECRET'));
  const paymentService = new PaymentService({
    clock,
    uow,
    repositoryFor: paymentRepositoryFactory,
    repository,
  });
  const webhookService = new WebhookService({
    clock,
    uow,
    repositoryFor: paymentRepositoryFactory,
    signer,
  });
  // The mock provider talks to this very process over loopback (docs/PLAN.md §5).
  const gateway = new MockProviderAdapter(
    signer,
    `http://127.0.0.1:${config.get('PORT')}/api/webhooks/payment`,
  );
  const settlementService = new SettlementService(repository, gateway);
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
