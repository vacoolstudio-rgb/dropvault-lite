// Must be rejected: application -> node:crypto (ids and hashes come through ports).
import { randomUUID } from 'node:crypto';

export const probe = [randomUUID];
