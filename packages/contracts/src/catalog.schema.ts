import { z } from 'zod';

import { isoDateTimeSchema, paginationQuerySchema, uuidSchema } from './common.schema.js';

export const offerCategorySchema = z.enum(['currency_pack', 'skin', 'bundle']);
export type OfferCategory = z.infer<typeof offerCategorySchema>;

export const gameViewSchema = z.object({ id: uuidSchema, name: z.string() });
export type GameView = z.infer<typeof gameViewSchema>;
export const gameListSchema = z.object({ items: z.array(gameViewSchema) });
export type GameList = z.infer<typeof gameListSchema>;

export const offerQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().min(1).max(100).optional(),
  gameId: uuidSchema.optional(),
  category: offerCategorySchema.optional(),
  opensFrom: isoDateTimeSchema.optional(),
  opensTo: isoDateTimeSchema.optional(),
  live: z.stringbool().optional(),
});
export type OfferQuery = z.infer<typeof offerQuerySchema>;

export const offerViewSchema = z.object({
  id: uuidSchema,
  gameId: uuidSchema,
  gameName: z.string(),
  name: z.string(),
  category: offerCategorySchema,
  priceMinor: z.number().int(),
  currency: z.string().length(3),
  opensAt: isoDateTimeSchema,
  stockTotal: z.number().int(),
  stockReserved: z.number().int(),
  available: z.number().int(),
  perPlayerLimit: z.number().int().nullable(),
});
export type OfferView = z.infer<typeof offerViewSchema>;

export const offerListSchema = z.object({
  items: z.array(offerViewSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
});
export type OfferList = z.infer<typeof offerListSchema>;

// Admin: create a drop (R23).
export const offerDraftSchema = z.object({
  gameId: uuidSchema,
  name: z.string().trim().min(1).max(120),
  category: offerCategorySchema,
  priceMinor: z.number().int().min(0),
  currency: z.string().length(3).default('USD'),
  opensAt: isoDateTimeSchema,
  stockTotal: z.number().int().min(1).max(100_000),
  perPlayerLimit: z.number().int().min(1).max(3).optional(),
});
export type OfferDraft = z.infer<typeof offerDraftSchema>;
