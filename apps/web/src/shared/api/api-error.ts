import { type ApiError, apiErrorSchema, type ErrorCode } from '@dropvault/contracts';
import type { SerializedError } from '@reduxjs/toolkit';
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

export interface ApiErrorView {
  readonly code: ErrorCode;
  readonly message: string;
}

// Every error the UI sees becomes { code, message }; components branch on the code only.
export function toApiError(error: FetchBaseQueryError | SerializedError | undefined): ApiErrorView {
  if (error === undefined) return { code: 'INTERNAL', message: 'Unknown error' };
  if ('status' in error) {
    const parsed = apiErrorSchema.safeParse(error.data);
    if (parsed.success) return parsed.data.error;
    if (error.status === 'FETCH_ERROR') return { code: 'INTERNAL', message: 'Network error' };
    return { code: 'INTERNAL', message: `Request failed (${String(error.status)})` };
  }
  return { code: 'INTERNAL', message: error.message ?? 'Unknown error' };
}

export const isApiErrorBody = (value: unknown): value is ApiError =>
  apiErrorSchema.safeParse(value).success;
