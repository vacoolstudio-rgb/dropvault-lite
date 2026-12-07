import type { ErrorCode } from '@dropvault/contracts';

// The only exception controllers raise; the error handler turns it into the canonical body.
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}
