import type { Order } from '../entities/order.entity.js';

export interface OrderRepository {
  insert(order: Order): Promise<void>;
  findByPaymentId(paymentId: string): Promise<Order | null>;
}
