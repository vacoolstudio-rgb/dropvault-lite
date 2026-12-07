import type { ProviderOutcome, WebhookResult } from '@dropvault/contracts';

import type { Result } from '../../../../shared/core/result.js';
import type { CheckoutError } from '../checkout.errors.js';
import type { Payment } from '../entities/payment.entity.js';

export interface CreatePaymentCommand {
  readonly paymentId: string;
  readonly reservationId: string;
  readonly playerId: string;
  readonly now: Date;
}

export interface ApplyWebhookCommand {
  readonly eventId: string;
  readonly paymentId: string;
  readonly status: ProviderOutcome;
  readonly orderId: string;
  readonly now: Date;
}

// Writes run bound to one transaction in the lock order payments -> reservations -> offer_inventory.
export interface PaymentRepository {
  createForReservation(command: CreatePaymentCommand): Promise<Result<Payment, CheckoutError>>;
  applyWebhook(command: ApplyWebhookCommand): Promise<Result<WebhookResult, CheckoutError>>;
  findById(id: string): Promise<Payment | null>;
}
