import { Prisma } from './prisma.client.js';

// Prisma codes for "could not reach / lost / timed out on the database" (docs: P1xxx, P2024).
// P2028 (transaction timeout, lock wait) is deliberately not here: it is a 500 worth seeing.
const UNAVAILABLE_CODES = new Set(['P1001', 'P1002', 'P1008', 'P1017', 'P2024']);
const UNAVAILABLE_TEXTS = [
  "can't reach database server",
  'server closed the connection',
  'connection terminated',
  'timeout exceeded when trying to connect',
  'connection timeout',
];

const messageOf = (error: unknown): string => {
  if (error instanceof Error) return `${error.message} ${messageOf(error.cause)}`;
  return typeof error === 'string' ? error : '';
};

// True when the request failed because the database was unreachable, lost or saturated: a 503,
// not a 500, so clients and the compose healthcheck see a retryable condition.
export function isDatabaseUnavailable(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && UNAVAILABLE_CODES.has(error.code))
    return true;
  if (error instanceof Prisma.PrismaClientInitializationError) return true;
  const text = messageOf(error).toLowerCase();
  return UNAVAILABLE_TEXTS.some((needle) => text.includes(needle));
}
