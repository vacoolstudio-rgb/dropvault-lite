// Ids are injected like time: services never call randomUUID() themselves.
export interface IdGenerator {
  next(): string;
}
