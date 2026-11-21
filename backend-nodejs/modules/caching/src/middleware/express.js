import { CacheEngine } from '../core/CacheEngine.js';

let defaultEngine = null;

function getDefaultEngine() {
  if (!defaultEngine) {
    defaultEngine = new CacheEngine();
  }
  return defaultEngine;
}

/**
 * Universal auto-caching middleware for Express, Connect, and Node HTTP.
 * Developer only needs:
 *   app.use(cacheMiddleware());
 *
 * Automatically inspects incoming requests, serves cache hits (with 304 Not Modified support),
 * injects Vercel CDN headers, captures outgoing response bodies, and automatically
 * invalidates cache on POST/PUT/DELETE mutations.
 *
 * @param {object} [options]
 * @param {CacheEngine} [options.engine] Custom CacheEngine instance
 * @param {number} [options.ttl=60] Cache TTL in seconds
 * @param {number} [options.swr=0] Stale-While-Revalidate window in seconds
 * @param {Function} [options.tags] Function (req, res) => string[] to dynamically tag routes
 * @param {Function|string[]} [options.invalidateTagsOnMutation] Tags to invalidate on mutation
 * @param {Function} [options.shouldCache] Predicate (req, res) => boolean
 * @param {boolean} [options.respectNoCache=true] Honor client Cache-Control: no-cache
 * @returns {Function} Express middleware (req, res, next)
 */
export function cacheMiddleware(options = {}) {
  const engine = options.engine || getDefaultEngine();
  const ttl = options.ttl !== undefined ? options.ttl : engine.options.ttl;
  const swr = options.swr !== undefined ? options.swr : engine.options.swr;
  const respectNoCache = options.respectNoCache !== false;

  return async function omniCacheExpressMiddleware(req, res, next) {
    const method = req.method.toUpperCase();

    // 1. Handle Mutation Methods (POST, PUT, PATCH, DELETE) -> Automatic Invalidation
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      res.on('finish', async () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            await engine.handleMutationInvalidation(req);

            if (options.invalidateTagsOnMutation) {
              const tagsToInvalidate =
                typeof options.invalidateTagsOnMutation === 'function'
                  ? options.invalidateTagsOnMutation(req, res)
                  : options.invalidateTagsOnMutation;
              if (tagsToInvalidate) {
                await engine.invalidateTags(tagsToInvalidate);
              }
            }
          } catch {
            // Silently continue
          }
        }
      });
      return next();
    }

    // 2. Only cache GET and HEAD requests
    if (method !== 'GET' && method !== 'HEAD') {
      return next();
    }

    // 3. Check client Cache-Control: no-cache bypass
    if (respectNoCache && (req.headers['cache-control'] === 'no-cache' || req.headers['pragma'] === 'no-cache')) {
      res.setHeader('X-Cache', 'BYPASS');
      return next();
    }

    // 4. Generate deterministic cache key
    const cacheKey = engine.generateKey(req);

    try {
      // 5. Check cache store
      const cached = await engine.get(cacheKey);

      if (cached) {
        const cachedHeaders = cached.headers || {};

        // Evaluate RFC 7232 conditional requests (If-None-Match)
        if (engine.checkFreshness(req.headers, cachedHeaders)) {
          res.setHeader('X-Cache', cached.isStale ? 'STALE' : 'HIT');
          if (cached.etag) res.setHeader('ETag', cached.etag);
          return res.status(304).end();
        }

        // Apply cached headers
        for (const [headerName, headerValue] of Object.entries(cachedHeaders)) {
          if (!res.getHeader(headerName)) {
            res.setHeader(headerName, headerValue);
          }
        }

        // Apply edge & telemetry headers (Vercel CDN, Age, ETag, X-Cache)
        const edgeHeaders = engine.createHeaders({
          ttl,
          swr,
          isStale: cached.isStale,
          cachedAt: cached.cachedAt,
          etag: cached.etag
        });

        for (const [k, v] of Object.entries(edgeHeaders)) {
          res.setHeader(k, v);
        }

        if (method === 'HEAD') {
          return res.status(cached.status || 200).end();
        }

        return res.status(cached.status || 200).send(cached.body);
      }

      // Cache MISS: proceed to route handlers and intercept output
      res.setHeader('X-Cache', 'MISS');

      // Intercept outgoing response headers with Edge CDN headers so Vercel caches it
      const edgeHeaders = engine.createHeaders({ ttl, swr });
      for (const [k, v] of Object.entries(edgeHeaders)) {
        if (k !== 'X-Cache' && !res.getHeader(k)) {
          res.setHeader(k, v);
        }
      }

      // Intercept res.send and res.json to capture response body
      const originalSend = res.send.bind(res);
      const originalJson = res.json ? res.json.bind(res) : null;
      let capturedBody = null;

      res.send = function (body) {
        capturedBody = body;
        return originalSend(body);
      };

      if (originalJson) {
        res.json = function (jsonBody) {
          capturedBody = jsonBody;
          return originalJson(jsonBody);
        };
      }

      res.on('finish', async () => {
        try {
          const statusCode = res.statusCode;
          const isEligible = statusCode >= 200 && statusCode < 300;
          const customCheck = options.shouldCache ? options.shouldCache(req, res) : true;

          if (isEligible && customCheck && capturedBody !== null) {
            const resHeaders = {};
            const rawHeaders = res.getHeaders ? res.getHeaders() : {};
            for (const [k, v] of Object.entries(rawHeaders)) {
              if (!['x-cache', 'age', 'set-cookie'].includes(k.toLowerCase())) {
                resHeaders[k.toLowerCase()] = v;
              }
            }

            let tags = [];
            if (options.tags) {
              tags = typeof options.tags === 'function' ? options.tags(req, res) : options.tags;
            }

            await engine.set(cacheKey, capturedBody, {
              ttl,
              swr,
              status: statusCode,
              headers: resHeaders,
              tags
            });
          }
        } catch {
          // Gracefully continue
        }
      });

      return next();
    } catch {
      // Safe fallback to next handler
      return next();
    }
  };
}
