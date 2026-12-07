import type { z } from 'zod';

// DTOs are classes over contract schemas: `class LoginDto extends zodDto(loginBodySchema) {}`.
// The class carries the schema for Fastify; nobody instantiates it, zod produces the values.
export function zodDto<S extends z.ZodType>(schema: S): { new (): object; readonly schema: S } {
  // eslint-disable-next-line @typescript-eslint/no-extraneous-class -- the class exists to carry the schema; instances are produced by zod, not by `new`
  class Dto {
    static readonly schema: S = schema;
  }
  return Dto;
}
