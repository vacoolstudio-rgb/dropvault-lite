import { z } from 'zod';

import { uuidSchema } from './common.schema.js';

export const playerRoleSchema = z.enum(['player', 'admin']);
export type PlayerRole = z.infer<typeof playerRoleSchema>;

export const loginBodySchema = z.object({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(256),
});
export type LoginBody = z.infer<typeof loginBodySchema>;

export const playerViewSchema = z.object({
  id: uuidSchema,
  username: z.string(),
  role: playerRoleSchema,
});
export type PlayerView = z.infer<typeof playerViewSchema>;

export const sessionResponseSchema = z.object({ player: playerViewSchema });
export type SessionResponse = z.infer<typeof sessionResponseSchema>;
