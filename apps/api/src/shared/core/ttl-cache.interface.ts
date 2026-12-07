// A small expiring cache driven by the Clock port, never by Date.now().
export interface TtlCache<K, V> {
  get(key: K): V | undefined;
  set(key: K, value: V): void;
  delete(key: K): void;
}
