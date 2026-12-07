import { z } from 'zod';

import { isoDateTimeSchema, uuidSchema } from './common.schema.js';

export const RESERVATION_MIN_QTY = 1;
export const RESERVATION_MAX_QTY = 3;

export const reservationStatusSchema = z.enum(['active', 'expired', 'converted', 'cancelled']);
export type ReservationStatus = z.infer<typeof reservationStatusSchema>;

export const reserveBodySchema = z.object({
  offerId: uuidSchema,
  qty: z.number().int().min(RESERVATION_MIN_QTY).max(RESERVATION_MAX_QTY),
});
export type ReserveBody = z.infer<typeof reserveBodySchema>;

export const reservationViewSchema = z.object({
  id: uuidSchema,
  offerId: uuidSchema,
  qty: z.number().int(),
  status: reservationStatusSchema,
  expiresAt: isoDateTimeSchema,
  createdAt: isoDateTimeSchema,
});
export type ReservationView = z.infer<typeof reservationViewSchema>;

export const reservationListSchema = z.object({ items: z.array(reservationViewSchema) });
export type ReservationList = z.infer<typeof reservationListSchema>;
