import type { ProviderOutcome, SettleResult } from '@dropvault/contracts';

import { err, ok, type Result } from '../../../../shared/core/result.js';
import {
  type CheckoutError,
  type PaymentRepository,
  paymentNotFound,
  type ProviderGateway,
} from '../../domain/index.js';

// The mock provider's pay page lands here: one event per (payment, outcome), delivered once per call.
// Pressing "deliver again" reuses the same eventId, which is how the duplicate demo works (R12).
export class SettlementService {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly gateway: ProviderGateway,
  ) {}

  async settle(
    playerId: string,
    paymentId: string,
    outcome: ProviderOutcome,
  ): Promise<Result<SettleResult, CheckoutError>> {
    const payment = await this.payments.findById(paymentId);
    if (payment?.playerId !== playerId) return err(paymentNotFound());
    const delivered = await this.gateway.deliver({
      eventId: `evt_${paymentId}_${outcome}`,
      paymentId,
      status: outcome,
    });
    return delivered.ok ? ok({ delivered: true, webhook: delivered.value }) : delivered;
  }
}
