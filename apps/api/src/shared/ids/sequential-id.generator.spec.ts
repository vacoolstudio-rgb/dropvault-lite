import { uuidSchema } from '@dropvault/contracts';
import { describe, expect, it } from 'vitest';

import { SequentialIdGenerator } from './sequential-id.generator.js';

describe('SequentialIdGenerator', () => {
  it('produces increasing, valid uuids', () => {
    const ids = new SequentialIdGenerator();
    const first = ids.next();
    const second = ids.next();
    expect(first).toBe('00000000-0000-4000-8000-000000000001');
    expect(second).toBe('00000000-0000-4000-8000-000000000002');
    expect(uuidSchema.safeParse(first).success).toBe(true);
  });
});
