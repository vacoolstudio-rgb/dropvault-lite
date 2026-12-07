import { apiErrorSchema, type ErrorCode, errorCodes } from '@dropvault/contracts';
import type { SerializedError } from '@reduxjs/toolkit';
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

export type FailureCode = ErrorCode | 'CONTRACT_MISMATCH' | 'NETWORK';

// Every failure the UI sees: the canonical error body parsed, or a client-side code.
export interface RequestFailure {
  readonly status: number;
  readonly code: FailureCode;
  readonly message: string;
}

const KNOWN_CODES: ReadonlySet<string> = new Set([...errorCodes, 'CONTRACT_MISMATCH', 'NETWORK']);
const isFailureCode = (value: string): value is FailureCode => KNOWN_CODES.has(value);

export const requestFailure = (
  status: number,
  code: FailureCode,
  message: string,
): RequestFailure => ({
  status,
  code,
  message,
});

export function toRequestFailure(
  error: FetchBaseQueryError | SerializedError | undefined,
): RequestFailure {
  if (error === undefined) return requestFailure(0, 'INTERNAL', 'Unknown error');
  if ('status' in error) {
    if (error.status === 'CUSTOM_ERROR') {
      const parsed = requestFailureSchemaGuard(error.data);
      if (parsed !== undefined) return parsed;
    }
    const parsed = apiErrorSchema.safeParse(error.data);
    const status = typeof error.status === 'number' ? error.status : 0;
    if (parsed.success)
      return requestFailure(status, parsed.data.error.code, parsed.data.error.message);
    if (error.status === 'FETCH_ERROR' || error.status === 'TIMEOUT_ERROR') {
      return requestFailure(0, 'NETWORK', 'Network error');
    }
    return requestFailure(status, 'INTERNAL', `Request failed (${String(error.status)})`);
  }
  return requestFailure(0, 'INTERNAL', error.message ?? 'Unknown error');
}

const requestFailureSchemaGuard = (value: unknown): RequestFailure | undefined =>
  typeof value === 'object' &&
  value !== null &&
  'status' in value &&
  'code' in value &&
  'message' in value &&
  typeof value.status === 'number' &&
  typeof value.code === 'string' &&
  isFailureCode(value.code) &&
  typeof value.message === 'string'
    ? requestFailure(value.status, value.code, value.message)
    : undefined;
