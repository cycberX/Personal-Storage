import { BaseStore } from './BaseStore.js';

/**
 * High-performance In-Memory LRU Cache with TTL and Tag Invalidation.
 * Zero external dependencies. Ideal for Render and warmed Serverless/Vercel containers.
 */
export class MemoryStore extends BaseStore {
  /**
   * @param {object} [options]
   * @param {number} [options.maxSize=5000] Maximum number of cached items
   * @param {number} [options.defaultTtl=60] Default TTL in seconds
   * @param {number} [options.cleanupIntervalMs=60000] Cleanup sweep interval (0 = disabled)
   */
  constructor(options = {}) {
    super();
    this.maxSize = options.maxSize || 5000;
    this.defaultTtl = options.defaultTtl || 60;
    this.store = new Map();
    this.tagIndex = new Map();

    if (options.cleanupIntervalMs !== 0) {
      const interval = options.cleanupIntervalMs || 60000;
      this.cleanupTimer = setInterval(() => {
        this.purgeExpired();
      }, interval);
      if (this.cleanupTimer && this.cleanupTimer.unref) {
        this.cleanupTimer.unref();
      }
    }
  }

  async get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;

    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.delete(key);
      return null;
    }

    // Refresh MRU position in Map
    this.store.delete(key);
    this.store.set(key, entry);

    return entry.value;
  }

  async set(key, value, options = {}) {
    const ttl = options.ttl !== undefined ? options.ttl : this.defaultTtl;
    const expiresAt = ttl > 0 ? Date.now() + ttl * 1000 : null;
    const tags = Array.isArray(options.tags) ? options.tags : [];

    if (this.store.has(key)) {
      this.unindexTags(key);
      this.store.delete(key);
    }

    if (this.store.size >= this.maxSize) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.delete(oldestKey);
      }
    }

    const entry = {
      value,
      expiresAt,
      tags,
      createdAt: Date.now()
    };

    this.store.set(key, entry);

    for (const tag of tags) {
      if (!this.tagIndex.has(tag)) {
        this.tagIndex.set(tag, new Set());
      }
      this.tagIndex.get(tag).add(key);
    }

    return true;
  }

  async delete(key) {
    if (!this.store.has(key)) return false;
    this.unindexTags(key);
    return this.store.delete(key);
  }

  unindexTags(key) {
    const entry = this.store.get(key);
    if (entry && entry.tags) {
      for (const tag of entry.tags) {
        const set = this.tagIndex.get(tag);
        if (set) {
          set.delete(key);
          if (set.size === 0) {
            this.tagIndex.delete(tag);
          }
        }
      }
    }
  }

  async deleteByPattern(pattern) {
    const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    const regex = new RegExp(`^${escaped}$`);

    let count = 0;
    for (const key of Array.from(this.store.keys())) {
      if (regex.test(key)) {
        this.delete(key);
        count++;
      }
    }
    return count;
  }

  async deleteByTags(tags) {
    const tagList = Array.isArray(tags) ? tags : [tags];
    const keysToDelete = new Set();

    for (const tag of tagList) {
      const keys = this.tagIndex.get(tag);
      if (keys) {
        for (const k of keys) {
          keysToDelete.add(k);
        }
      }
    }

    for (const key of keysToDelete) {
      this.delete(key);
    }

    return keysToDelete.size;
  }

  async clear() {
    this.store.clear();
    this.tagIndex.clear();
  }

  purgeExpired() {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (entry.expiresAt && now > entry.expiresAt) {
        this.delete(key);
      }
    }
  }

  size() {
    return this.store.size;
  }

  async close() {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    await this.clear();
  }
}
