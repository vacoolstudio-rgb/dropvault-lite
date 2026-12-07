import { z } from 'zod';

import { isoDateTimeSchema, uuidSchema } from './common.schema.js';

export const paymentStatusSchema = z.enum(['pending', 'succeeded', 'failed', 'refund_required']);
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

export const paymentRequestSchema = z.object({ reservationId: uuidSchema });
export type PaymentRequest = z.infer<typeof paymentRequestSchema>;

export const paymentViewSchema = z.object({
  id: uuidSchema,
  reservationId: uuidSchema,
  offerId: uuidSchema,
  qty: z.number().int(),
  amountMinor: z.number().int(),
  currency: z.string().length(3),
  status: paymentStatusSchema,
  orderId: uuidSchema.optional(),
  createdAt: isoDateTimeSchema,
});
export type PaymentView = z.infer<typeof paymentViewSchema>;

// ---- provider <-> api contract ----
export const WEBHOOK_SIGNATURE_HEADER = 'x-signature';

export const providerOutcomeSchema = z.enum(['succeeded', 'failed']);
export type ProviderOutcome = z.infer<typeof providerOutcomeSchema>;

export const webhookEventSchema = z.object({
  eventId: z.string().min(1).max(128),
  paymentId: uuidSchema,
  status: providerOutcomeSchema,
});
export type WebhookEvent = z.infer<typeof webhookEventSchema>;

// The string the HMAC covers. Both the mock provider and the webhook build it from the event.
export const webhookSignaturePayload = (event: WebhookEvent): string =>
  `${event.eventId}.${event.paymentId}.${event.status}`;

export const webhookOutcomeSchema = z.enum([
  'order_created',
  'refund_required',
  'failed',
  'ignored',
]);
export type WebhookOutcome = z.infer<typeof webhookOutcomeSchema>;

export const webhookResultSchema = z.object({
  outcome: webhookOutcomeSchema,
  duplicate: z.boolean(),
});
export type WebhookResult = z.infer<typeof webhookResultSchema>;

export const settleBodySchema = z.object({ paymentId: uuidSchema, outcome: providerOutcomeSchema });
export type SettleBody = z.infer<typeof settleBodySchema>;

export const settleResultSchema = z.object({
  delivered: z.literal(true),
  webhook: webhookResultSchema,
});
export type SettleResult = z.infer<typeof settleResultSchema>;
