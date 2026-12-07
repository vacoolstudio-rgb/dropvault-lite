import { Prisma } from './prisma.client.js';

export const PG_UNIQUE_VIOLATION = '23505';
export const PG_FOREIGN_KEY_VIOLATION = '23503';

const PRISMA_TO_PG: Readonly<Record<string, string>> = {
  P2002: PG_UNIQUE_VIOLATION,
  P2003: PG_FOREIGN_KEY_VIOLATION,
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

// Raw statements fail with P2010; the SQLSTATE sits at meta.driverAdapterError.cause.originalCode.
const rawSqlState = (meta: Record<string, unknown>): string | undefined => {
  const direct = meta['code'];
  if (typeof direct === 'string') return direct;
  const adapterError = meta['driverAdapterError'];
  const cause = isRecord(adapterError) ? adapterError['cause'] : undefined;
  const original = isRecord(cause) ? cause['originalCode'] : undefined;
  return typeof original === 'string' ? original : undefined;
};

// SQLSTATE of a failed statement, whether Prisma mapped it (P2002/P2003) or passed it raw (P2010).
export function pgErrorCode(error: unknown): string | undefined {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return undefined;
  const mapped = PRISMA_TO_PG[error.code];
  if (mapped !== undefined) return mapped;
  return isRecord(error.meta) ? rawSqlState(error.meta) : undefined;
}
