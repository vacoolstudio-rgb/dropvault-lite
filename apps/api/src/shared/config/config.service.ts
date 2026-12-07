import type { ZodError } from 'zod';

import { err, ok, type Result } from '../core/result.js';

import { type Env, envSchema } from './env.schema.js';

// Typed, validated access to the environment. The only reader of process.env.
export class ConfigService {
  static load(
    source: Readonly<Record<string, string | undefined>>,
  ): Result<ConfigService, ZodError> {
    const parsed = envSchema.safeParse(source);
    return parsed.success ? ok(new ConfigService(parsed.data)) : err(parsed.error);
  }

  private constructor(private readonly env: Env) {}

  get<K extends keyof Env>(key: K): Env[K] {
    return this.env[key];
  }
}
