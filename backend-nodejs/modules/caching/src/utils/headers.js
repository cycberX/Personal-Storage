/**
 * Builds standard RFC 7234, RFC 9213, and Vercel Edge caching headers.
 * Enables automatic edge CDN caching on Vercel without any Redis.
 */
export function buildCacheHeaders(options = {}, envInfo = {}) {
  const {
    ttl = 60,
    swr = 0,
    browserTtl = 0,
    isStale = false,
    cachedAt = null,
    etag = null
  } = options;

  const headers = {};

  // 1. Standard Cache-Control header
  // browserTtl defaults to 0 (or small) so browsers check with edge/server,
  // while s-maxage instructs Vercel Edge CDN to cache it globally!
  const directives = ['public'];
  if (browserTtl > 0) {
    directives.push(`max-age=${browserTtl}`);
  } else {
    directives.push('max-age=0');
  }

  if (ttl > 0) {
    directives.push(`s-maxage=${ttl}`);
  }

  if (swr > 0) {
    directives.push(`stale-while-revalidate=${swr}`);
  }

  headers['Cache-Control'] = directives.join(', ');

  // 2. Vercel Edge specific header (supported natively on Vercel Edge Network)
  if (ttl > 0) {
    let vercelCdn = `max-age=${ttl}`;
    if (swr > 0) {
      vercelCdn += `, stale-while-revalidate=${swr}`;
    }
    headers['Vercel-CDN-Cache-Control'] = vercelCdn;
    headers['CDN-Cache-Control'] = vercelCdn;
  }

  // 3. ETag
  if (etag) {
    headers['ETag'] = etag;
  }

  // 4. Age header
  if (cachedAt) {
    const age = Math.max(0, Math.floor((Date.now() - cachedAt) / 1000));
    headers['Age'] = String(age);
  }

  // 5. X-Cache telemetry indicator
  headers['X-Cache'] = isStale ? 'STALE' : 'HIT';

  return headers;
}
