import type { PaymentStatus } from '@dropvault/contracts';

export interface Payment {
  readonly id: string;
  readonly reservationId: string;
  readonly playerId: string;
  readonly offerId: string;
  readonly qty: number;
  readonly amountMinor: number;
  readonly currency: string;
  readonly status: PaymentStatus;
  readonly orderId: string | null;
  readonly createdAt: Date;
}
