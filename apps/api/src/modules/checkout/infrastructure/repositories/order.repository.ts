import type { Db } from '../../../../shared/db/prisma.client.js';
import { Order, type OrderRepository } from '../../domain/index.js';

export class PrismaOrderRepository implements OrderRepository {
  constructor(private readonly db: Db) {}

  async insert(order: Order): Promise<void> {
    await this.db.$executeRaw`
      INSERT INTO orders (id, payment_id, player_id, offer_id, qty, amount_minor, currency, created_at)
      VALUES (${order.id}::uuid, ${order.paymentId}::uuid, ${order.playerId}::uuid, ${order.offerId}::uuid,
              ${order.qty}, ${order.amountMinor}, ${order.currency}, ${order.createdAt}::timestamptz)`;
  }

  async findByPaymentId(paymentId: string): Promise<Order | null> {
    const row = await this.db.order.findUnique({ where: { paymentId } });
    return row === null ? null : new Order(row);
  }
}
