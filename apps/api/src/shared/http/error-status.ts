import type { ErrorCode } from '@dropvault/contracts';

// One table: every DomainError code maps to exactly one HTTP status (docs/PLAN.md §2).
export const ERROR_STATUS: Readonly<Record<ErrorCode, number>> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  INVALID_CREDENTIALS: 401,
  INVALID_SIGNATURE: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  OFFER_NOT_FOUND: 404,
  PAYMENT_NOT_FOUND: 404,
  OFFER_NOT_OPEN: 409,
  SOLD_OUT: 409,
  ALREADY_RESERVED: 409,
  PLAYER_LIMIT_EXCEEDED: 409,
  RESERVATION_NOT_ACTIVE: 409,
  PROVIDER_DELIVERY_FAILED: 502,
  INTERNAL: 500,
};
