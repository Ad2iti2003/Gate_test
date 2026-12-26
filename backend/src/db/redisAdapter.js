/**
 * Optional Redis adapter for exam session timers, caching & auto-save state.
 * Falls back transparently to in-memory TTL store when REDIS_URL is absent.
 */

class InMemoryRedisAdapter {
  constructor() {
    this.map = new Map();
    this.mode = 'in-memory';
  }

  async get(key) {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key, value, ttlSeconds = 14400) {
    this.map.set(key, {
      value,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
    });
    return 'OK';
  }

  async del(key) {
    this.map.delete(key);
    return 1;
  }
}

export const cache = new InMemoryRedisAdapter();
