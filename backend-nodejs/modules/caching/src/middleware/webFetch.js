import { CacheEngine } from '../core/CacheEngine.js';
import { generateETag } from '../core/ETag.js';

let defaultEngine = null;

function getDefaultEngine() {
  if (!defaultEngine) {
    defaultEngine = new CacheEngine();
  }
  return defaultEngine;
}

/**
 * Higher-order function wrapper for Web Fetch API standard (Next.js App Router, Vercel Edge, Cloudflare, Hono).
 * Signature: (request: Request, context?: any) => Promise<Response>
 *
 * Developer only needs:
 *   export const GET = withEdgeCache(async (request) => {
 *     return Response.json({ data });
 *   });
 *
 * @param {Function} handler Handler taking (Request, context) => Promise<Response>
 * @param {object} [options]
 * @returns {Function} Wrapped handler
 */
export function withEdgeCache(handler, options = {}) {
  const engine = options.engine || getDefaultEngine();
  const ttl = options.ttl !== undefined ? options.ttl : engine.options.ttl;
  const swr = options.swr !== undefined ? options.swr : engine.options.swr;

  return async function cachedEdgeHandler(request, context) {
    const method = request.method.toUpperCase();

    // 1. Invalidation on mutations
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      const response = await handler(request, context);
      if (response && response.status >= 200 && response.status < 300) {
        try {
          await engine.handleMutationInvalidation(request);
          if (options.invalidateTagsOnMutation) {
            const tags =
              typeof options.invalidateTagsOnMutation === 'function'
                ? options.invalidateTagsOnMutation(request, response)
                : options.invalidateTagsOnMutation;
            if (tags) await engine.invalidateTags(tags);
          }
        } catch {
          // Ignore
        }
      }
      return response;
    }

    if (method !== 'GET' && method !== 'HEAD') {
      return handler(request, context);
    }

    // 2. Client Cache-Control bypass
    const clientCacheControl = request.headers.get('cache-control');
    if (clientCacheControl === 'no-cache' || request.headers.get('pragma') === 'no-cache') {
      const response = await handler(request, context);
      const headers = new Headers(response.headers);
      headers.set('X-Cache', 'BYPASS');
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
      });
    }

    // 3. Cache lookup
    const cacheKey = engine.generateKey(request);

    try {
      const cached = await engine.get(cacheKey);

      if (cached) {
        const reqHeadersObj = {};
        request.headers.forEach((v, k) => {
          reqHeadersObj[k.toLowerCase()] = v;
        });

        // 304 conditional check
        if (engine.checkFreshness(reqHeadersObj, cached.headers || {})) {
          const headers = new Headers();
          headers.set('X-Cache', cached.isStale ? 'STALE' : 'HIT');
          if (cached.etag) headers.set('ETag', cached.etag);
          return new Response(null, { status: 304, headers });
        }

        const headers = new Headers();
        // Restore cached headers
        for (const [k, v] of Object.entries(cached.headers || {})) {
          headers.set(k, v);
        }

        // Apply Edge CDN headers
        const edgeHeaders = engine.createHeaders({
          ttl,
          swr,
          isStale: cached.isStale,
          cachedAt: cached.cachedAt,
          etag: cached.etag
        });

        for (const [k, v] of Object.entries(edgeHeaders)) {
          headers.set(k, v);
        }

        if (method === 'HEAD') {
          return new Response(null, { status: cached.status || 200, headers });
        }

        const bodyData = typeof cached.body === 'object' ? JSON.stringify(cached.body) : cached.body;
        return new Response(bodyData, { status: cached.status || 200, headers });
      }

      // Cache MISS: execute handler
      const response = await handler(request, context);
      const statusCode = response.status;

      if (statusCode >= 200 && statusCode < 300) {
        // Clone response to read body
        const cloned = response.clone();
        let body;
        const contentType = cloned.headers.get('content-type') || '';

        if (contentType.includes('application/json')) {
          try {
            body = await cloned.json();
          } catch {
            body = await cloned.text();
          }
        } else {
          body = await cloned.text();
        }

        const resHeaders = {};
        response.headers.forEach((v, k) => {
          if (!['x-cache', 'age', 'set-cookie'].includes(k.toLowerCase())) {
            resHeaders[k.toLowerCase()] = v;
          }
        });

        const etag = engine.options.etag ? generateETag(body) : null;
        if (etag) {
          resHeaders['etag'] = etag;
        }

        await engine.set(cacheKey, body, {
          ttl,
          swr,
          status: statusCode,
          headers: resHeaders,
          etag
        });

        const newHeaders = new Headers(response.headers);
        newHeaders.set('X-Cache', 'MISS');

        const edgeHeaders = engine.createHeaders({ ttl, swr, etag });
        for (const [k, v] of Object.entries(edgeHeaders)) {
          if (k !== 'X-Cache' && !newHeaders.has(k)) {
            newHeaders.set(k, v);
          }
        }

        return new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers: newHeaders
        });
      }

      return response;
    } catch {
      return handler(request, context);
    }
  };
}
