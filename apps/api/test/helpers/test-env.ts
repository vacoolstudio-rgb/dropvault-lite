// Integration tests run against their own database; the app's env schema stays at 9 variables.
export const TEST_DATABASE_URL =
  process.env['DATABASE_URL_TEST'] ??
  'postgresql://dropvault:dropvault@localhost:5432/dropvault_test';

export const testEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: TEST_DATABASE_URL,
  DB_POOL_MAX: '20',
  SESSION_SECRET: 'integration-test-session-secret-0123456789',
  WEBHOOK_SECRET: 'integration-test-webhook-secret-0123456789',
  RESERVATION_TTL_MINUTES: '5',
  SWEEP_INTERVAL_SECONDS: '5',
  LOG_LEVEL: 'silent',
};
