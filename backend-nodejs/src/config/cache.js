import { cache, cacheMiddleware } from '../../modules/caching/index.js';

/**
 * Custom cache middleware configured for drive APIs
 * Automatically caches GET endpoints with 60 second default TTL and handles RFC 7232 ETags
 */
export const apiCacheMiddleware = cacheMiddleware({
  ttl: 60,
  respectNoCache: true,
  shouldCache: (req) => {
    // Exclude real-time dashboard, analytics, and telemetry endpoints from caching
    if (
      req.originalUrl &&
      (req.originalUrl.startsWith('/api/dashboard') ||
        req.originalUrl.startsWith('/api/storage/analytics'))
    ) {
      return false;
    }
    return true;
  }
});

/**
 * Invalidate files and folders cache when mutations occur (upload, move, delete)
 */
export async function invalidateDriveCache() {
  try {
    if (cache.store && typeof cache.store.clear === 'function') {
      await cache.store.clear();
    } else {
      await cache.invalidate('*');
    }
  } catch (err) {
    console.warn('[Cache] Invalidation warning:', err.message);
  }
}

/**
 * Purge cache by key pattern or completely
 */
export async function purgeCache(key = null) {
  if (key) {
    return await cache.delete(key);
  }
  if (cache.store && typeof cache.store.clear === 'function') {
    return await cache.store.clear();
  }
  return await cache.invalidate('*');
}

/**
 * Get cache engine metrics
 */
export async function getCacheStats() {
  return cache.getStats();
}

export { cache, cacheMiddleware };
