import { randomUUID } from 'node:crypto';

import type { IdGenerator } from '../core/id-generator.interface.js';

export class RandomIdGenerator implements IdGenerator {
  next(): string {
    return randomUUID();
  }
}
