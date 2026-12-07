// Application log port: one line per business event, `event` = <module>.<what_happened>, plus ids.
// Never request bodies, never secrets. Implemented over pino in the wiring; NullLogger in tests.
export type LogFields = Readonly<Record<string, string | number | boolean | null | undefined>>;

export interface Logger {
  info(event: string, fields: LogFields): void;
  warn(event: string, fields: LogFields): void;
  error(event: string, fields: LogFields): void;
}
