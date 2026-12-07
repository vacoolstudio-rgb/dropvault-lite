import { describe, expect, it } from 'vitest';

import { ConfigService } from './config.service.js';

const valid = {
  DATABASE_URL: 'postgresql://dropvault:dropvault@localhost:5432/dropvault_test',
  SESSION_SECRET: 'unit-test-session-secret-0123456789abcdef',
  WEBHOOK_SECRET: 'unit-test-webhook-secret-0123456789abcdef',
};

describe('ConfigService', () => {
  it('applies defaults and coerces numbers', () => {
    const result = ConfigService.load({ ...valid, PORT: '4000' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.get('PORT')).toBe(4000);
    expect(result.value.get('RESERVATION_TTL_MINUTES')).toBe(5);
    expect(result.value.get('LOG_LEVEL')).toBe('info');
  });

  it('rejects a short secret and names the variable', () => {
    const result = ConfigService.load({ ...valid, SESSION_SECRET: 'short' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.issues.map((issue) => issue.path.join('.'))).toContain('SESSION_SECRET');
  });

  it('rejects a missing DATABASE_URL', () => {
    expect(ConfigService.load({ ...valid, DATABASE_URL: undefined }).ok).toBe(false);
  });
});
