import type { BankDetails, IfscLookupPort, RequestOptions } from '@ifsc/shared';

interface CacheEntry {
  value: BankDetails;
  expiresAt: number;
}

export interface CacheOptions {
  ttlMs: number;
  maxEntries: number;
  now?: () => number;
}

/**
 * Decorator that adds a bounded TTL cache to any lookup port.
 * It follows the same port, so callers do not know about the cache.
 */
export class CachingLookupClient implements IfscLookupPort {
  private readonly entries = new Map<string, CacheEntry>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  private readonly now: () => number;

  constructor(
    private readonly inner: IfscLookupPort,
    options: CacheOptions,
  ) {
    this.ttlMs = options.ttlMs;
    this.maxEntries = Math.max(1, options.maxEntries);
    this.now = options.now ?? Date.now;
  }

  async lookup(ifsc: string, options?: RequestOptions): Promise<BankDetails> {
    const key = ifsc.trim().toUpperCase();
    const hit = this.entries.get(key);
    if (hit && hit.expiresAt > this.now()) {
      // Refresh recency for oldest-entry eviction.
      this.entries.delete(key);
      this.entries.set(key, hit);
      return hit.value;
    }
    if (hit) this.entries.delete(key);

    const value = await this.inner.lookup(key, options);
    this.entries.set(key, { value, expiresAt: this.now() + this.ttlMs });
    if (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();
      if (!oldest.done) this.entries.delete(oldest.value);
    }
    return value;
  }

  size(): number {
    return this.entries.size;
  }
}
