import { z } from 'zod';

// Every API response carries the server's clock in this header; the SPA derives all countdowns from it.
export const SERVER_TIME_HEADER = 'x-server-time';

export const uuidSchema = z.uuid();
export const idParamsSchema = z.object({ id: uuidSchema });
export type IdParams = z.infer<typeof idParamsSchema>;

export const isoDateTimeSchema = z.iso.datetime();

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
