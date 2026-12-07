import { describe, expect, it } from 'vitest';

import { hashPassword, isPasswordMatch } from './password-hash.js';

describe('password hash', () => {
  it('verifies the right password and rejects a wrong one', async () => {
    const stored = await hashPassword('dropvault');
    expect(stored.startsWith('scrypt$')).toBe(true);
    expect(await isPasswordMatch('dropvault', stored)).toBe(true);
    expect(await isPasswordMatch('dropvaul', stored)).toBe(false);
  });

  it('rejects malformed stored values without throwing', async () => {
    expect(await isPasswordMatch('x', 'plain')).toBe(false);
    expect(await isPasswordMatch('x', 'scrypt$00')).toBe(false);
  });
});
