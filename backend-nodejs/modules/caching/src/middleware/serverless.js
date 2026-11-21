import { CacheEngine } from '../core/CacheEngine.js';

let defaultEngine = null;

function getDefaultEngine() {
  if (!defaultEngine) {
    defaultEngine = new CacheEngine();
  }
  return defaultEngine;
}

/**
 * Higher-order function wrapper for Vercel Serverless Functions and Next.js API Routes (req, res).
 * Developer only needs:
 *   export default withCache(async (req, res) => {
 *     res.status(200).json({ data });
 *   });
 *
 * @param {Function} handler Serverless handler (req, res) => Promise<any>|any
 * @param {object} [options]
 * @returns {Function} Wrapped serverless handler
 */
export function withCache(handler, options = {}) {
  const engine = options.engine || getDefaultEngine();
  const ttl = options.ttl !== undefined ? options.ttl : engine.options.ttl;
  const swr = options.swr !== undefined ? options.swr : engine.options.swr;

  return async function cachedServerlessHandler(req, res) {
    const method = (req.method || 'GET').toUpperCase();

    // 1. Handle Mutation Methods (POST, PUT, PATCH, DELETE)
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      const originalJson = res.json ? res.json.bind(res) : null;
      const originalSend = res.send ? res.send.bind(res) : null;

      const triggerInvalidation = async () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            await engine.handleMutationInvalidation(req);
            if (options.invalidateTagsOnMutation) {
              const tags =
                typeof options.invalidateTagsOnMutation === 'function'
                  ? options.invalidateTagsOnMutation(req, res)
                  : options.invalidateTagsOnMutation;
              if (tags) await engine.invalidateTags(tags);
            }
          } catch {
            // Ignore
          }
        }
      };

      if (originalJson) {
        res.json = function (data) {
          triggerInvalidation();
          return originalJson(data);
        };
      } else if (originalSend) {
        res.send = function (data) {
          triggerInvalidation();
          return originalSend(data);
        };
      }

      return handler(req, res);
    }

    if (method !== 'GET' && method !== 'HEAD') {
      return handler(req, res);
    }

    // 2. Client Cache-Control bypass
    if (req.headers && (req.headers['cache-control'] === 'no-cache' || req.headers['pragma'] === 'no-cache')) {
      res.setHeader('X-Cache', 'BYPASS');
      return handler(req, res);
    }

    // 3. Cache lookup
    const cacheKey = engine.generateKey(req);

    try {
      const cached = await engine.get(cacheKey);

      if (cached) {
        const cachedHeaders = cached.headers || {};

        // 304 conditional check
        if (engine.checkFreshness(req.headers || {}, cachedHeaders)) {
          res.setHeader('X-Cache', cached.isStale ? 'STALE' : 'HIT');
          if (cached.etag) res.setHeader('ETag', cached.etag);
          return res.status ? res.status(304).end() : (res.statusCode = 304, res.end());
        }

        // Apply headers
        for (const [k, v] of Object.entries(cachedHeaders)) {
          if (!res.getHeader || !res.getHeader(k)) {
            res.setHeader(k, v);
          }
        }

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
          return res.status ? res.status(cached.status || 200).end() : (res.statusCode = cached.status || 200, res.end());
        }

        if (res.status) {
          return res.status(cached.status || 200).send ? res.status(cached.status || 200).send(cached.body) : res.status(cached.status || 200).json(cached.body);
        }
        res.statusCode = cached.status || 200;
        return res.end(typeof cached.body === 'object' ? JSON.stringify(cached.body) : cached.body);
      }

      // Cache MISS
      res.setHeader('X-Cache', 'MISS');
      const edgeHeaders = engine.createHeaders({ ttl, swr });
      for (const [k, v] of Object.entries(edgeHeaders)) {
        if (k !== 'X-Cache' && (!res.getHeader || !res.getHeader(k))) {
          res.setHeader(k, v);
        }
      }

      // Intercept output
      let capturedBody = null;
      const originalSend = res.send ? res.send.bind(res) : null;
      const originalJson = res.json ? res.json.bind(res) : null;
      const originalEnd = res.end ? res.end.bind(res) : null;

      const cacheResponse = async (body) => {
        const statusCode = res.statusCode || 200;
        if (statusCode >= 200 && statusCode < 300 && body !== null) {
          const resHeaders = {};
          if (res.getHeaders) {
            for (const [k, v] of Object.entries(res.getHeaders())) {
              if (!['x-cache', 'age', 'set-cookie'].includes(k.toLowerCase())) {
                resHeaders[k.toLowerCase()] = v;
              }
            }
          }
          await engine.set(cacheKey, body, {
            ttl,
            swr,
            status: statusCode,
            headers: resHeaders
          });
        }
      };

      if (originalJson) {
        res.json = function (jsonBody) {
          capturedBody = jsonBody;
          cacheResponse(jsonBody).catch(() => {});
          return originalJson(jsonBody);
        };
      }

      if (originalSend) {
        res.send = function (body) {
          if (capturedBody === null) {
            capturedBody = body;
            cacheResponse(body).catch(() => {});
          }
          return originalSend(body);
        };
      }

      if (!originalJson && !originalSend && originalEnd) {
        res.end = function (chunk, ...args) {
          if (chunk && capturedBody === null) {
            capturedBody = chunk;
            cacheResponse(chunk).catch(() => {});
          }
          return originalEnd(chunk, ...args);
        };
      }

      return await handler(req, res);
    } catch {
      return handler(req, res);
    }
  };
}
