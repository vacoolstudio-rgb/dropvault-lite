import { randomUUID } from 'node:crypto';

import type { Clock } from '../../../../shared/core/clock.interface.js';
import { err, ok, type Result } from '../../../../shared/core/result.js';
import {
  type CheckoutError,
  type Payment,
  type PaymentRepository,
  paymentNotFound,
} from '../../domain/index.js';
import type { PaymentRepositoryFactory, UnitOfWork } from '../interfaces/unit-of-work.interface.js';

export interface PaymentServiceDependencies {
  readonly clock: Clock;
  readonly uow: UnitOfWork;
  readonly repositoryFor: PaymentRepositoryFactory;
  readonly repository: PaymentRepository;
}

export class PaymentService {
  constructor(private readonly deps: PaymentServiceDependencies) {}

  // One payment per reservation: a repeated call returns the existing one (R9).
  create(playerId: string, reservationId: string): Promise<Result<Payment, CheckoutError>> {
    const now = this.deps.clock.now();
    return this.deps.uow.run((tx) =>
      this.deps.repositoryFor(tx).createForReservation({
        paymentId: randomUUID(),
        reservationId,
        playerId,
        now,
      }),
    );
  }

  // Another player's payment is reported as missing (R17).
  async getOwned(playerId: string, paymentId: string): Promise<Result<Payment, CheckoutError>> {
    const payment = await this.deps.repository.findById(paymentId);
    return payment?.playerId === playerId ? ok(payment) : err(paymentNotFound());
  }
}
