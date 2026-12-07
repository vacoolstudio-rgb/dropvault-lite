import type { Db } from '../../../../shared/db/prisma.client.js';
import type { AdminOrderPage, Purchase, PurchaseReader } from '../../domain/index.js';

export class PurchaseReadModel implements PurchaseReader {
  constructor(private readonly db: Db) {}

  async listByPlayer(playerId: string): Promise<readonly Purchase[]> {
    const rows = await this.db.payment.findMany({
      where: { playerId },
      include: { offer: { select: { name: true } }, order: { select: { id: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map((row) => ({
      paymentId: row.id,
      orderId: row.order?.id ?? null,
      offerId: row.offerId,
      offerName: row.offer.name,
      qty: row.qty,
      amountMinor: row.amountMinor,
      currency: row.currency,
      status: row.status,
      createdAt: row.createdAt,
    }));
  }

  async listOrders(page: number, pageSize: number): Promise<AdminOrderPage> {
    const [rows, total] = await Promise.all([
      this.db.order.findMany({
        include: { player: { select: { username: true } }, offer: { select: { name: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.order.count(),
    ]);
    return {
      items: rows.map((row) => ({
        id: row.id,
        playerUsername: row.player.username,
        offerName: row.offer.name,
        qty: row.qty,
        amountMinor: row.amountMinor,
        currency: row.currency,
        createdAt: row.createdAt,
      })),
      total,
    };
  }
}
