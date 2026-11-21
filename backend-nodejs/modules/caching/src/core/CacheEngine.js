import { detectEnvironment } from '../utils/env.js';
import { MemoryStore } from '../stores/MemoryStore.js';
import { FileStore } from '../stores/FileStore.js';
import { TieredStore } from '../stores/TieredStore.js';
import { KeyGenerator } from './KeyGenerator.js';
import { StampedeLock } from './StampedeLock.js';
import { generateETag, isFresh } from './ETag.js';
import { buildCacheHeaders } from '../utils/headers.js';

/**
 * Universal Cache Engine.
 * Self-contained, zero external tools/Redis required.
 * Fully optimized for Vercel, Render, and Serverless.
 */
export class CacheEngine {
  /**
   * @param {object} [options]
   * @param {BaseStore} [options.store] Explicit store instance
   * @param {'memory'|'file'|'tiered'|'auto'} [options.driver='auto'] Store driver
   * @param {number} [options.ttl=60] Default TTL in seconds
   * @param {number} [options.swr=0] Stale-While-Revalidate window in seconds
   * @param {string} [options.prefix='omnicache:'] Key prefix
   * @param {string[]} [options.varyBy=[]] Request headers to vary cache by
   * @param {boolean} [options.stampedeProtection=true] Singleflight request deduplication
   * @param {boolean} [options.etag=true] Auto ETag generation & 304 Not Modified support
   * @param {boolean} [options.autoInvalidateMutations=true] Purge GET cache on POST/PUT/PATCH/DELETE
   * @param {string} [options.fileDir] Directory for file-based cache storage
   * @param {Function} [options.shouldCache] Custom caching predicate (req, res) => boolean
   */
  constructor(options = {}) {
    this.options = {
      driver: 'auto',
      ttl: 60,
      swr: 0,
      prefix: 'omnicache:',
      stampedeProtection: true,
      etag: true,
      autoInvalidateMutations: true,
      ...options
    };

    this.envInfo = detectEnvironment();
    this.store = this._resolveStore(this.options);
    this.keyGenerator = new KeyGenerator({
      prefix: this.options.prefix,
      varyBy: this.options.varyBy,
      customKeyGenerator: this.options.keyGenerator
    });
    this.lock = new StampedeLock();

    this.stats = {
      hits: 0,
      misses: 0,
      stales: 0,
      writes: 0,
      deletes: 0,
      errors: 0
    };
  }

  _resolveStore(options) {
    if (options.store) {
      return options.store;
    }

    const driver = options.driver || 'auto';

    if (driver === 'file') {
      return new FileStore({ dir: options.fileDir || this.envInfo.defaultCacheDir, defaultTtl: options.ttl });
    }

    if (driver === 'tiered') {
      return new TieredStore({
        dir: options.fileDir || this.envInfo.defaultCacheDir,
        defaultTtl: options.ttl,
        maxMemoryEntries: options.maxMemoryEntries || 1000
      });
    }

    if (driver === 'memory') {
      return new MemoryStore({ maxSize: options.maxMemoryEntries || 5000, defaultTtl: options.ttl });
    }

    // 'auto' driver selection:
    // If running on Vercel or Serverless with /tmp available: TieredStore (L1 Memory + L2 File /tmp)
    // gives the best balance of speed and container persistence with 0 external tools!
    if (this.envInfo.isServerless) {
      return new TieredStore({
        dir: options.fileDir || this.envInfo.defaultCacheDir,
        defaultTtl: options.ttl,
        maxMemoryEntries: options.maxMemoryEntries || 1000
      });
    }

    // On Render and persistent servers: MemoryStore by default, ultra-fast and reliable
    return new MemoryStore({ maxSize: options.maxMemoryEntries || 5000, defaultTtl: options.ttl });
  }

  /**
   * Generates a deterministic cache key from a request.
   * @param {object} req
   * @returns {string}
   */
  generateKey(req) {
    return this.keyGenerator.generate(req);
  }

  /**
   * Retrieves an item from the cache.
   * @param {string} key
   * @returns {Promise<{ body: any, isStale: boolean, headers: object, status: number, etag: string, cachedAt: number } | null>}
   */
  async get(key) {
    try {
      const record = await this.store.get(key);
      if (!record) {
        this.stats.misses++;
        return null;
      }

      const now = Date.now();
      const isExpired = record.expiresAt && now > record.expiresAt;

      if (isExpired) {
        const swrWindow = (record.swr !== undefined ? record.swr : this.options.swr) * 1000;
        const swrDeadline = record.expiresAt + swrWindow;

        if (now <= swrDeadline) {
          this.stats.stales++;
          return {
            ...record,
            isStale: true
          };
        } else {
          await this.store.delete(key);
          this.stats.misses++;
          return null;
        }
      }

      this.stats.hits++;
      return {
        ...record,
        isStale: false
      };
    } catch (err) {
      this.stats.errors++;
      return null;
    }
  }

  /**
   * Stores a response in cache.
   * @param {string} key
   * @param {any} body
   * @param {object} [options]
   * @returns {Promise<boolean>}
   */
  async set(key, body, options = {}) {
    try {
      const ttl = options.ttl !== undefined ? options.ttl : this.options.ttl;
      const swr = options.swr !== undefined ? options.swr : this.options.swr;
      const tags = options.tags || [];

      let etag = options.etag;
      if (!etag && this.options.etag) {
        etag = generateETag(body);
      }

      const headers = { ...(options.headers || {}) };
      if (etag && !headers['etag'] && !headers['ETag']) {
        headers['etag'] = etag;
      }

      const record = {
        body,
        status: options.status || 200,
        headers,
        etag,
        ttl,
        swr,
        tags,
        cachedAt: Date.now(),
        expiresAt: ttl > 0 ? Date.now() + ttl * 1000 : null
      };

      const storageTtl = ttl > 0 ? ttl + swr : 0;
      await this.store.set(key, record, { ttl: storageTtl, tags });

      this.stats.writes++;
      return true;
    } catch (err) {
      this.stats.errors++;
      return false;
    }
  }

  /**
   * Executes a fetcher with stampede lock, caching the result.
   * @param {string} key
   * @param {Function} fetcher
   * @param {object} [options]
   * @returns {Promise<any>}
   */
  async wrap(key, fetcher, options = {}) {
    const cached = await this.get(key);
    if (cached && !cached.isStale) {
      return cached.body;
    }

    if (cached && cached.isStale) {
      // Revalidate in background
      this.lock.acquire(key, async () => {
        try {
          const fresh = await fetcher();
          await this.set(key, fresh, options);
        } catch {
          // Keep stale on error
        }
      }).catch(() => {});

      return cached.body;
    }

    if (this.options.stampedeProtection) {
      return this.lock.acquire(key, async () => {
        // Double check store directly without incrementing misses counter twice
        const recheckRecord = await this.store.get(key);
        if (recheckRecord && (!recheckRecord.expiresAt || Date.now() <= recheckRecord.expiresAt)) {
          this.stats.hits++;
          return recheckRecord.body !== undefined ? recheckRecord.body : recheckRecord;
        }

        const result = await fetcher();
        await this.set(key, result, options);
        return result;
      });
    }

    const result = await fetcher();
    await this.set(key, result, options);
    return result;
  }

  /**
   * Deletes a cache key.
   * @param {string} key
   * @returns {Promise<boolean>}
   */
  async delete(key) {
    this.stats.deletes++;
    return this.store.delete(key);
  }

  /**
   * Invalidates all cache entries matching a pattern.
   * @param {string} pattern
   * @returns {Promise<number>}
   */
  async invalidate(pattern) {
    this.stats.deletes++;
    return this.store.deleteByPattern(pattern);
  }

  /**
   * Invalidates all cache entries tagged with any of the tags.
   * @param {string|string[]} tags
   * @returns {Promise<number>}
   */
  async invalidateTags(tags) {
    this.stats.deletes++;
    return this.store.deleteByTags(tags);
  }

  /**
   * Automatically invalidates cached GET routes when a mutation request occurs.
   * e.g. POST /api/products -> invalidates omnicache:GET:/api/products*
   * @param {object} req
   */
  async handleMutationInvalidation(req) {
    if (!this.options.autoInvalidateMutations) return;

    let pathname = '';
    if (typeof Request !== 'undefined' && req instanceof Request) {
      pathname = new URL(req.url).pathname;
    } else {
      const rawUrl = req.originalUrl || req.url || '';
      pathname = rawUrl.split('?')[0];
    }

    if (!pathname) return;

    const segments = pathname.split('/').filter(Boolean);
    const baseResource = segments.length > 0 ? `/${segments[0]}` : pathname;

    const pattern = `${this.options.prefix}GET:${baseResource}*`;
    await this.invalidate(pattern);
  }

  /**
   * Checks RFC 7232 freshness for 304 responses.
   */
  checkFreshness(reqHeaders, resHeaders) {
    return isFresh(reqHeaders, resHeaders);
  }

  /**
   * Builds Edge CDN & HTTP headers (Vercel-CDN-Cache-Control, Cache-Control, ETag, Age, X-Cache).
   */
  createHeaders(params) {
    return buildCacheHeaders(params, this.envInfo);
  }

  /**
   * Returns cache metrics.
   */
  getStats() {
    const totalRequests = this.stats.hits + this.stats.misses + this.stats.stales;
    const hitRate = totalRequests > 0 ? ((this.stats.hits + this.stats.stales) / totalRequests) * 100 : 0;

    return {
      ...this.stats,
      totalRequests,
      hitRate: `${hitRate.toFixed(2)}%`,
      environment: this.envInfo.platform,
      store: this.store.constructor.name
    };
  }

  async close() {
    this.lock.clear();
    await this.store.close();
  }
}
