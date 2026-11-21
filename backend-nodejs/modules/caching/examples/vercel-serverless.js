/**
 * Example: Vercel Serverless Function (e.g. api/users.js)
 *
 * Developer only wraps the function with `withCache`:
 *   export default withCache(handler, { ttl: 60 });
 *
 * Automatically:
 * - Emits Vercel-CDN-Cache-Control and Cache-Control headers for Vercel's global Edge CDN
 * - Caches in warm container memory + /tmp storage (Zero Redis needed!)
 * - Serves 304 Not Modified when client provides If-None-Match
 * - Injects X-Cache diagnostic headers
 */

import { withCache } from '../index.js';

let queryCount = 0;

async function handler(req, res) {
  // Simulate slow database query
  queryCount++;
  await new Promise((resolve) => setTimeout(resolve, 50));

  res.status(200).json({
    status: 'success',
    data: [
      { id: 1, name: 'Alice' },
      { id: 2, name: 'Bob' }
    ],
    queryCount,
    generatedAt: new Date().toISOString()
  });
}

// Wrap with OmniCache - developer only sets this up!
export default withCache(handler, {
  ttl: 60,  // Cache for 60 seconds
  swr: 180  // Serve stale while revalidating for 3 minutes
});
