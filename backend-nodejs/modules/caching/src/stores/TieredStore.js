import { BaseStore } from './BaseStore.js';
import { MemoryStore } from './MemoryStore.js';
import { FileStore } from './FileStore.js';

/**
 * Two-tier cache store:
 * L1: In-Memory LRU (microsecond speed)
 * L2: File/Disk (/tmp) (persists within container/server lifecycle without consuming RAM)
 * Completely self-contained with zero external tools or Redis.
 */
export class TieredStore extends BaseStore {
  /**
   * @param {object} [options]
   * @param {BaseStore} [options.l1] Local in-memory store
   * @param {BaseStore} [options.l2] Local disk store
   */
  constructor(options = {}) {
    super();
    this.l1 = options.l1 || new MemoryStore({ maxSize: options.maxMemoryEntries || 1000 });
    this.l2 = options.l2 || new FileStore({ dir: options.dir, defaultTtl: options.defaultTtl });
  }

  async get(key) {
    // 1. Try L1 memory
    const l1Val = await this.l1.get(key);
    if (l1Val !== null) {
      return l1Val;
    }

    // 2. Try L2 disk
    const l2Val = await this.l2.get(key);
    if (l2Val !== null) {
      // Hydrate L1 memory for subsequent calls
      await this.l1.set(key, l2Val, { ttl: l2Val.ttl });
      return l2Val;
    }

    return null;
  }

  async set(key, value, options = {}) {
    await Promise.all([
      this.l1.set(key, value, options),
      this.l2.set(key, value, options)
    ]);
    return true;
  }

  async delete(key) {
    const [l1Del, l2Del] = await Promise.all([
      this.l1.delete(key),
      this.l2.delete(key)
    ]);
    return l1Del || l2Del;
  }

  async deleteByPattern(pattern) {
    const [l1Count, l2Count] = await Promise.all([
      this.l1.deleteByPattern(pattern),
      this.l2.deleteByPattern(pattern)
    ]);
    return Math.max(l1Count, l2Count);
  }

  async deleteByTags(tags) {
    const [l1Count, l2Count] = await Promise.all([
      this.l1.deleteByTags(tags),
      this.l2.deleteByTags(tags)
    ]);
    return Math.max(l1Count, l2Count);
  }

  async clear() {
    await Promise.all([this.l1.clear(), this.l2.clear()]);
  }

  async close() {
    await Promise.all([this.l1.close(), this.l2.close()]);
  }
}
