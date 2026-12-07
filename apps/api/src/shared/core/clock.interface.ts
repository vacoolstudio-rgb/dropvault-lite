// The only source of time in the api (CLAUDE.md §2).
export interface Clock {
  now(): Date;
}
