import type { Payment } from '../entities/payment.entity.js';

// Rows in, rows out. Locking variants run FOR UPDATE inside the current transaction.
export interface PaymentRepository {
  lockById(id: string): Promise<Payment | null>;
  lockByReservation(reservationId: string): Promise<Payment | null>;
  insert(payment: Payment): Promise<void>;
  save(payment: Payment): Promise<void>;
  findById(id: string): Promise<Payment | null>;
}
