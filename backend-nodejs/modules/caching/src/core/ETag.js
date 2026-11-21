import crypto from 'node:crypto';

/**
 * Computes an ETag header for a given body (String, Buffer, or Object).
 * @param {string|Buffer|object} body
 * @param {object} options
 * @param {boolean} [options.weak=true]
 * @returns {string} ETag value formatted as W/"hash-len" or "hash-len"
 */
export function generateETag(body, options = {}) {
  const { weak = true } = options;

  let buffer;
  if (Buffer.isBuffer(body)) {
    buffer = body;
  } else if (typeof body === 'string') {
    buffer = Buffer.from(body);
  } else {
    buffer = Buffer.from(JSON.stringify(body || ''));
  }

  if (buffer.length === 0) {
    return weak ? 'W/"0-0"' : '"0-0"';
  }

  const hash = crypto
    .createHash('sha1')
    .update(buffer)
    .digest('base64url')
    .substring(0, 27);

  const lenHex = buffer.length.toString(16);
  const tag = `"${lenHex}-${hash}"`;

  return weak ? `W/${tag}` : tag;
}

/**
 * Checks if the request is fresh according to RFC 7232.
 * @param {object} reqHeaders
 * @param {object} resHeaders
 * @returns {boolean} true if client has cached copy that is still valid (304 eligible)
 */
export function isFresh(reqHeaders = {}, resHeaders = {}) {
  const ifNoneMatch = reqHeaders['if-none-match'];
  const ifModifiedSince = reqHeaders['if-modified-since'];

  if (!ifNoneMatch && !ifModifiedSince) {
    return false;
  }

  // If-None-Match takes precedence over If-Modified-Since
  if (ifNoneMatch) {
    const etag = resHeaders['etag'] || resHeaders['ETag'];
    if (!etag) return false;

    if (ifNoneMatch === '*') return true;

    const normalizeTag = (tag) => tag.trim().replace(/^W\//, '');
    const currentNorm = normalizeTag(etag);

    const clientTags = ifNoneMatch.split(',').map((t) => normalizeTag(t));
    return clientTags.includes(currentNorm);
  }

  // Fallback to If-Modified-Since
  if (ifModifiedSince) {
    const lastModified = resHeaders['last-modified'] || resHeaders['Last-Modified'];
    if (!lastModified) return false;

    const ifModifiedSinceTime = Date.parse(ifModifiedSince);
    const lastModifiedTime = Date.parse(lastModified);

    if (isNaN(ifModifiedSinceTime) || isNaN(lastModifiedTime)) {
      return false;
    }

    return lastModifiedTime <= ifModifiedSinceTime;
  }

  return false;
}
