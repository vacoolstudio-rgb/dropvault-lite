import { randomUUID } from 'node:crypto';

import type { WebhookEvent, WebhookResult } from '@dropvault/contracts';

import type { Clock } from '../../../../shared/core/clock.interface.js';
import { err, type Result } from '../../../../shared/core/result.js';
import { type CheckoutError, invalidSignature, type WebhookSigner } from '../../domain/index.js';
import type { PaymentRepositoryFactory, UnitOfWork } from '../interfaces/unit-of-work.interface.js';

export interface WebhookServiceDependencies {
  readonly clock: Clock;
  readonly uow: UnitOfWork;
  readonly repositoryFor: PaymentRepositoryFactory;
  readonly signer: WebhookSigner;
}

// D3: signature first, then one transaction: payment FOR UPDATE -> inbox -> effects -> outcome.
export class WebhookService {
  constructor(private readonly deps: WebhookServiceDependencies) {}

  handle(
    event: WebhookEvent,
    signature: string | undefined,
  ): Promise<Result<WebhookResult, CheckoutError>> {
    if (!this.deps.signer.isValid(event, signature))
      return Promise.resolve(err(invalidSignature()));
    const now = this.deps.clock.now();
    return this.deps.uow.run((tx) =>
      this.deps.repositoryFor(tx).applyWebhook({ ...event, orderId: randomUUID(), now }),
    );
  }
}
