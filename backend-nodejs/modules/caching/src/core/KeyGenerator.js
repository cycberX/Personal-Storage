/**
 * Deterministic cache key generator.
 * Normalizes query string ordering, filters tracking params, and handles header variations.
 */
export class KeyGenerator {
  constructor(options = {}) {
    this.prefix = options.prefix || 'omnicache:';
    this.varyBy = options.varyBy || [];
    this.ignoredQueryParams = new Set(
      (options.ignoredQueryParams || [
        'utm_source',
        'utm_medium',
        'utm_campaign',
        'utm_term',
        'utm_content',
        'gclid',
        'fbclid',
        '_'
      ]).map((p) => p.toLowerCase())
    );
    this.customKeyGenerator = options.customKeyGenerator || null;
  }

  /**
   * Generates a stable cache key from an incoming request.
   * Works for both Node (req) and Fetch API (Request).
   * @param {object} req - Express / Node req or Fetch Request
   * @param {object} [overrideOptions]
   * @returns {string}
   */
  generate(req, overrideOptions = {}) {
    if (this.customKeyGenerator) {
      return this.customKeyGenerator(req, overrideOptions);
    }

    const prefix = overrideOptions.prefix !== undefined ? overrideOptions.prefix : this.prefix;

    let method = 'GET';
    let pathname = '';
    let search = '';
    const headers = {};

    // Check if it's a standard Web Fetch Request
    if (typeof Request !== 'undefined' && req instanceof Request) {
      method = req.method.toUpperCase();
      const url = new URL(req.url);
      pathname = url.pathname;
      search = url.search;
      if (req.headers && typeof req.headers.get === 'function') {
        const varyList = overrideOptions.varyBy || this.varyBy;
        for (const h of varyList) {
          const val = req.headers.get(h.toLowerCase());
          if (val) headers[h.toLowerCase()] = val;
        }
      }
    } else {
      // Node.js / Express req
      method = (req.method || 'GET').toUpperCase();
      const rawUrl = req.originalUrl || req.url || '/';
      const [pathPart, queryPart] = rawUrl.split('?');
      pathname = pathPart || '/';
      search = queryPart ? `?${queryPart}` : '';

      const reqHeaders = req.headers || {};
      const varyList = overrideOptions.varyBy || this.varyBy;
      for (const h of varyList) {
        const lowerH = h.toLowerCase();
        if (reqHeaders[lowerH]) {
          headers[lowerH] = reqHeaders[lowerH];
        }
      }
    }

    // Normalize and sort query string
    const normalizedQuery = this.normalizeQuery(search, overrideOptions.ignoredQueryParams);

    // Build the key
    let key = `${prefix}${method}:${pathname}`;
    if (normalizedQuery) {
      key += `?${normalizedQuery}`;
    }

    // Append headers variation if any
    const headerKeys = Object.keys(headers).sort();
    if (headerKeys.length > 0) {
      const headerPart = headerKeys.map((k) => `${k}=${headers[k]}`).join('&');
      key += `|vary:${headerPart}`;
    }

    return key;
  }

  /**
   * Sorts query parameters and removes ignored tracking params.
   * @param {string} searchString e.g. "?b=2&a=1&utm_source=twitter"
   * @param {Set|Array} [additionalIgnored]
   * @returns {string} e.g. "a=1&b=2"
   */
  normalizeQuery(searchString, additionalIgnored) {
    if (!searchString || searchString === '?') return '';

    const cleanStr = searchString.startsWith('?') ? searchString.slice(1) : searchString;
    const params = new URLSearchParams(cleanStr);
    const ignored = additionalIgnored
      ? new Set([...this.ignoredQueryParams, ...additionalIgnored.map((p) => p.toLowerCase())])
      : this.ignoredQueryParams;

    const pairs = [];
    params.forEach((value, key) => {
      if (!ignored.has(key.toLowerCase())) {
        pairs.push([key, value]);
      }
    });

    if (pairs.length === 0) return '';

    // Sort by key, then by value
    pairs.sort((a, b) => {
      const keyCompare = a[0].localeCompare(b[0]);
      if (keyCompare !== 0) return keyCompare;
      return a[1].localeCompare(b[1]);
    });

    return pairs.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  }
}
