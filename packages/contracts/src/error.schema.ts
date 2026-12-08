import { z } from 'zod';

// Every error code the API can return. The SPA switches on these, never on messages.
export const errorCodes = [
  'VALIDATION_ERROR',
  'UNAUTHORIZED',
  'INVALID_CREDENTIALS',
  'FORBIDDEN',
  'NOT_FOUND',
  'RESERVATION_NOT_FOUND',
  'GAME_NOT_FOUND',
  'OFFER_NOT_FOUND',
  'OFFER_NOT_OPEN',
  'SOLD_OUT',
  'ALREADY_RESERVED',
  'PLAYER_LIMIT_EXCEEDED',
  'RESERVATION_NOT_ACTIVE',
  'PAYMENT_NOT_PENDING',
  'PAYMENT_NOT_FOUND',
  'INVALID_SIGNATURE',
  'WEBHOOK_EVENT_MISMATCH',
  'PROVIDER_DELIVERY_FAILED',
  'TOO_MANY_REQUESTS',
  'SERVICE_UNAVAILABLE',
  'INTERNAL',
] as const;
export type ErrorCode = (typeof errorCodes)[number];

// The single error body shape (docs/PLAN.md §2).
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.enum(errorCodes),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;
