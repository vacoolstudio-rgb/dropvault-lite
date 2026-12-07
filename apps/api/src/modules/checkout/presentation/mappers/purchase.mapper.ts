import type { AdminOrderList, PurchaseList } from '@dropvault/contracts';

import type { AdminOrderPage, Purchase } from '../../domain/index.js';

export const toPurchaseList = (purchases: readonly Purchase[]): PurchaseList => ({
  items: purchases.map((purchase) => ({
    paymentId: purchase.paymentId,
    ...(purchase.orderId !== null && { orderId: purchase.orderId }),
    offerId: purchase.offerId,
    offerName: purchase.offerName,
    qty: purchase.qty,
    amountMinor: purchase.amountMinor,
    currency: purchase.currency,
    status: purchase.status,
    createdAt: purchase.createdAt.toISOString(),
  })),
});

export const toAdminOrderList = (
  page: AdminOrderPage,
  pageNumber: number,
  pageSize: number,
): AdminOrderList => ({
  items: page.items.map((order) => ({
    id: order.id,
    playerUsername: order.playerUsername,
    offerName: order.offerName,
    qty: order.qty,
    amountMinor: order.amountMinor,
    currency: order.currency,
    createdAt: order.createdAt.toISOString(),
  })),
  page: pageNumber,
  pageSize,
  total: page.total,
});
