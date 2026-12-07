import type {
  ProviderOutcome,
  WebhookEvent,
  WebhookOutcome,
  WebhookResult,
} from '@dropvault/contracts';

import type { Clock } from '../../../../shared/core/clock.interface.js';
import type { IdGenerator } from '../../../../shared/core/id-generator.interface.js';
import { InvariantViolation } from '../../../../shared/core/invariant-violation.js';
import type { Logger } from '../../../../shared/core/logger.interface.js';
import { err, ok, type Result } from '../../../../shared/core/result.js';
import {
  type CheckoutError,
  invalidSignature,
  Order,
  type Payment,
  paymentNotFound,
  webhookEventMismatch,
  type WebhookSigner,
} from '../../domain/index.js';
import type { CheckoutTx, UnitOfWork } from '../interfaces/unit-of-work.interface.js';

export interface WebhookServiceDependencies {
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly uow: UnitOfWork;
  readonly signer: WebhookSigner;
  readonly logger: Logger;
}

// Transition results are unwrapped here: the payment was just read as pending under FOR UPDATE,
// so an Err means the model and the row disagree, which is a bug, not a request error.
const settled = (result: Result<Payment, CheckoutError>): Payment => {
  if (!result.ok) throw new InvariantViolation(result.error.message);
  return result.value;
};

// D3: signature first, then one transaction: payment FOR UPDATE -> inbox -> effects -> outcome.
export class WebhookService {
  constructor(private readonly deps: WebhookServiceDependencies) {}

  private async applyEffects(
    tx: CheckoutTx,
    payment: Payment,
    status: ProviderOutcome,
    now: Date,
  ): Promise<WebhookOutcome> {
    if (payment.status !== 'pending') return 'ignored';
    if (status === 'failed') {
      await tx.fulfilment.release(payment.reservationId, now, 'cancelled');
      await tx.payments.save(settled(payment.fail(now)));
      return 'failed';
    }
    const isConverted = await tx.fulfilment.convert(payment.reservationId, now);
    if (!isConverted) {
      // Late success: the window is over, the units are or were released, nobody gets goods (R13).
      await tx.fulfilment.release(payment.reservationId, now, 'expired');
      await tx.payments.save(settled(payment.requireRefund(now)));
      return 'refund_required';
    }
    await tx.orders.insert(Order.paid(payment, this.deps.ids.next(), now));
    await tx.payments.save(settled(payment.succeed(now)));
    return 'order_created';
  }

  async handle(
    event: WebhookEvent,
    signature: string | undefined,
  ): Promise<Result<WebhookResult, CheckoutError>> {
    const ids = { eventId: event.eventId, paymentId: event.paymentId };
    this.deps.logger.info('webhook.received', { ...ids, status: event.status });
    if (!this.deps.signer.isValid(event, signature)) {
      this.deps.logger.warn('webhook.rejected', { ...ids, code: 'INVALID_SIGNATURE' });
      return err(invalidSignature());
    }
    const now = this.deps.clock.now();
    const result = await this.deps.uow.run<WebhookResult, CheckoutError>(async (tx) => {
      const payment = await tx.payments.lockById(event.paymentId);
      if (payment === null) return err(paymentNotFound());

      const recorded = await tx.inbox.record({
        eventId: event.eventId,
        paymentId: event.paymentId,
        status: event.status,
        receivedAt: now,
      });
      if (!recorded.recorded) {
        // the same event id for another payment is a provider bug, not a duplicate to acknowledge
        return recorded.paymentId === payment.id
          ? ok({ outcome: recorded.outcome ?? 'ignored', duplicate: true })
          : err(webhookEventMismatch());
      }

      const outcome = await this.applyEffects(tx, payment, event.status, now);
      await tx.inbox.setOutcome(event.eventId, outcome);
      return ok({ outcome, duplicate: false });
    });
    if (result.ok) {
      this.deps.logger.info('webhook.applied', {
        ...ids,
        outcome: result.value.outcome,
        duplicate: result.value.duplicate,
      });
    } else {
      this.deps.logger.warn('webhook.rejected', { ...ids, code: result.error.code });
    }
    return result;
  }
}
