import { describe, expect, it } from 'vitest';

import { createSecretMasker, databasePasswordOf } from './secret-mask.js';

describe('secret masker', () => {
  it('masks every configured secret in messages and stacks', () => {
    const mask = createSecretMasker([
      'super-session-secret-0123456789',
      'hook-secret-abcdefghij',
      'dbpass123',
    ]);
    expect(mask('signature with hook-secret-abcdefghij failed')).toBe(
      'signature with [redacted] failed',
    );
    expect(mask('at connect (postgresql://u:dbpass123@db/x)')).toBe(
      'at connect (postgresql://u:[redacted]@db/x)',
    );
    expect(mask('nothing here')).toBe('nothing here');
  });

  it('ignores secrets too short to be meaningful and extracts the database password', () => {
    expect(createSecretMasker(['abc'])('abc abc')).toBe('abc abc');
    expect(databasePasswordOf('postgresql://dropvault:p%40ss@localhost:5432/db')).toBe('p@ss');
    expect(databasePasswordOf('postgresql://localhost/db')).toBeUndefined();
    expect(databasePasswordOf('not a url')).toBeUndefined();
  });
});
