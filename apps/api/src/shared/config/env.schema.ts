import { z } from 'zod';

// The whole environment contract. At most 12 variables (CLAUDE.md §5).
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DATABASE_URL: z.string().min(1),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  SESSION_SECRET: z.string().min(32),
  WEBHOOK_SECRET: z.string().min(32),
  RESERVATION_TTL_MINUTES: z.coerce.number().int().min(1).default(5),
  SWEEP_INTERVAL_SECONDS: z.coerce.number().int().min(1).default(5),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  SESSION_TTL_HOURS: z.coerce
    .number()
    .int()
    .min(1)
    .max(24 * 30)
    .default(24),
  // Secure cookies need https; compose serves plain http, so the default is off and explicit.
  COOKIE_SECURE: z.stringbool().default(false),
});

export type Env = z.infer<typeof envSchema>;
