import type { Clock } from '../core/clock.interface.js';
import type { TtlCache } from '../core/ttl-cache.interface.js';

interface Entry<V> {
  readonly value: V;
  readonly expiresAt: number;
}

export interface InMemoryTtlCacheOptions {
  readonly ttlMs: number;
  // oldest entries are evicted first once the size is reached (Map keeps insertion order)
  readonly maxEntries: number;
}

export class InMemoryTtlCache<K, V> implements TtlCache<K, V> {
  private readonly entries = new Map<K, Entry<V>>();

  constructor(
    private readonly clock: Clock,
    private readonly options: InMemoryTtlCacheOptions,
  ) {}

  get(key: K): V | undefined {
    const entry = this.entries.get(key);
    if (entry === undefined) return undefined;
    if (entry.expiresAt <= this.clock.now().getTime()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: K, value: V): void {
    this.entries.delete(key);
    if (this.entries.size >= this.options.maxEntries) {
      const oldest = this.entries.keys().next();
      if (!oldest.done) this.entries.delete(oldest.value);
    }
    this.entries.set(key, { value, expiresAt: this.clock.now().getTime() + this.options.ttlMs });
  }

  delete(key: K): void {
    this.entries.delete(key);
  }
}
