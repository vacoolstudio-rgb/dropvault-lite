import type { AdminOrderPage, Purchase, PurchaseReader } from '../../domain/index.js';

export class PurchaseService {
  constructor(private readonly purchases: PurchaseReader) {}

  // The player id comes from the session only (invariant 6).
  listMine(playerId: string): Promise<readonly Purchase[]> {
    return this.purchases.listByPlayer(playerId);
  }

  listOrders(page: number, pageSize: number): Promise<AdminOrderPage> {
    return this.purchases.listOrders(page, pageSize);
  }
}
