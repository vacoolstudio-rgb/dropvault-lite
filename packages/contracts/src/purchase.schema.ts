import { z } from 'zod';

import { isoDateTimeSchema, uuidSchema } from './common.schema.js';
import { paymentStatusSchema } from './payment.schema.js';

export const purchaseViewSchema = z.object({
  paymentId: uuidSchema,
  orderId: uuidSchema.optional(),
  offerId: uuidSchema,
  offerName: z.string(),
  qty: z.number().int(),
  amountMinor: z.number().int(),
  currency: z.string().length(3),
  status: paymentStatusSchema,
  createdAt: isoDateTimeSchema,
});
export type PurchaseView = z.infer<typeof purchaseViewSchema>;
export const purchaseListSchema = z.object({ items: z.array(purchaseViewSchema) });
export type PurchaseList = z.infer<typeof purchaseListSchema>;

export { paginationQuerySchema as adminOrderQuerySchema } from './common.schema.js';
export const adminOrderViewSchema = z.object({
  id: uuidSchema,
  playerUsername: z.string(),
  offerName: z.string(),
  qty: z.number().int(),
  amountMinor: z.number().int(),
  currency: z.string().length(3),
  createdAt: isoDateTimeSchema,
});
export type AdminOrderView = z.infer<typeof adminOrderViewSchema>;
export const adminOrderListSchema = z.object({
  items: z.array(adminOrderViewSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
});
export type AdminOrderList = z.infer<typeof adminOrderListSchema>;
