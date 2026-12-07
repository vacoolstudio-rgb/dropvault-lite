import type { PaymentStatus } from '@dropvault/contracts';

// A player's purchase history row: every payment attempt with its status (R16).
export interface Purchase {
  readonly paymentId: string;
  readonly orderId: string | null;
  readonly offerId: string;
  readonly offerName: string;
  readonly qty: number;
  readonly amountMinor: number;
  readonly currency: string;
  readonly status: PaymentStatus;
  readonly createdAt: Date;
}

export interface AdminOrder {
  readonly id: string;
  readonly playerUsername: string;
  readonly offerName: string;
  readonly qty: number;
  readonly amountMinor: number;
  readonly currency: string;
  readonly createdAt: Date;
}

export interface AdminOrderPage {
  readonly items: readonly AdminOrder[];
  readonly total: number;
}

export interface PurchaseReader {
  listByPlayer(playerId: string): Promise<readonly Purchase[]>;
  listOrders(page: number, pageSize: number): Promise<AdminOrderPage>;
}
