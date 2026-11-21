/**
 * Helper utility functions for Cloudnairy SDK
 */

/**
 * Format bytes into human-readable string and parsed metrics
 * @param {number} bytes
 * @param {number} [decimals=2]
 * @returns {{ bytes: number, value: number, unit: string, formatted: string, inKB: number, inMB: number, inGB: number }}
 */
export function formatBytes(bytes, decimals = 2) {
  if (bytes === 0 || !bytes || isNaN(bytes)) {
    return {
      bytes: 0,
      value: 0,
      unit: 'Bytes',
      formatted: '0 Bytes',
      inKB: 0,
      inMB: 0,
      inGB: 0
    };
  }

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB'];

  const i = Math.floor(Math.log(Math.abs(bytes)) / Math.log(k));
  const value = parseFloat((bytes / Math.pow(k, i)).toFixed(dm));

  return {
    bytes: Number(bytes),
    value,
    unit: sizes[i] || 'Bytes',
    formatted: `${value} ${sizes[i] || 'Bytes'}`,
    inKB: parseFloat((bytes / 1024).toFixed(dm)),
    inMB: parseFloat((bytes / (1024 * 1024)).toFixed(dm)),
    inGB: parseFloat((bytes / (1024 * 1024 * 1024)).toFixed(dm))
  };
}

/**
 * Convert bytes directly to Megabytes
 * @param {number} bytes
 * @param {number} [decimals=2]
 * @returns {number}
 */
export function bytesToMB(bytes, decimals = 2) {
  if (!bytes) return 0;
  return parseFloat((bytes / (1024 * 1024)).toFixed(decimals));
}

/**
 * Convert bytes directly to Gigabytes
 * @param {number} bytes
 * @param {number} [decimals=2]
 * @returns {number}
 */
export function bytesToGB(bytes, decimals = 2) {
  if (!bytes) return 0;
  return parseFloat((bytes / (1024 * 1024 * 1024)).toFixed(decimals));
}

/**
 * Infer resource_type ('image' | 'video' | 'raw') and mime type from filename or path
 * @param {string} filenameOrUrl
 * @returns {{ resourceType: 'image' | 'video' | 'raw', mimeType: string, extension: string }}
 */
export function inferMediaType(filenameOrUrl) {
  if (!filenameOrUrl || typeof filenameOrUrl !== 'string') {
    return { resourceType: 'image', mimeType: 'application/octet-stream', extension: '' };
  }

  const clean = filenameOrUrl.split('?')[0].split('#')[0];
  const lastDot = clean.lastIndexOf('.');
  const ext = lastDot !== -1 ? clean.substring(lastDot + 1).toLowerCase() : '';

  const imageExts = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    bmp: 'image/bmp',
    tiff: 'image/tiff',
    ico: 'image/x-icon',
    avif: 'image/avif',
    heic: 'image/heic'
  };

  const videoExts = {
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    avi: 'video/x-msvideo',
    mkv: 'video/x-matroska',
    flv: 'video/x-flv',
    wmv: 'video/x-ms-wmv',
    m4v: 'video/mp4',
    '3gp': 'video/3gpp'
  };

  if (imageExts[ext]) {
    return { resourceType: 'image', mimeType: imageExts[ext], extension: ext };
  }
  if (videoExts[ext]) {
    return { resourceType: 'video', mimeType: videoExts[ext], extension: ext };
  }
  return { resourceType: 'raw', mimeType: 'application/octet-stream', extension: ext };
}

/**
 * Concurrent map executor for batch operations
 * @template T, R
 * @param {T[]} items
 * @param {(item: T, index: number) => Promise<R>} fn
 * @param {number} [concurrency=4]
 * @returns {Promise<R[]>}
 */
export async function pMap(items, fn, concurrency = 4) {
  const results = new Array(items.length);
  let currentIndex = 0;

  async function worker() {
    while (currentIndex < items.length) {
      const idx = currentIndex++;
      results[idx] = await fn(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}
