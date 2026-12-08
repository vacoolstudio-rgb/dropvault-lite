export type RouteLogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal' | 'silent';

// Passed to controllers whose GET routes are polled by the SPA (CLAUDE.md §2 Logging).
export interface QuietRoutes {
  readonly quietLogLevel: RouteLogLevel;
}
