/**
 * Example: Next.js App Router Route Handler (e.g. app/api/products/route.ts)
 *
 * Developer only wraps the GET export with `withEdgeCache`:
 *   export const GET = withEdgeCache(handler, { ttl: 60 });
 *
 * Automatically:
 * - Emits Vercel Edge CDN headers (s-maxage, stale-while-revalidate, ETag)
 * - Caches in container memory + /tmp
 * - Auto-invalidates when POST/DELETE mutations run
 */

import { withEdgeCache } from '../index.js';

let dbHits = 0;

// GET handler
export const GET = withEdgeCache(
  async (request) => {
    dbHits++;
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category') || 'all';

    return Response.json({
      category,
      dbHits,
      products: [
        { id: 'p1', name: 'MacBook Pro', category: 'electronics' },
        { id: 'p2', name: 'Coffee Mug', category: 'home' }
      ]
    });
  },
  { ttl: 120, swr: 300 }
);

// POST handler (mutations automatically invalidate GET /api/products cache!)
export const POST = withEdgeCache(async (request) => {
  const body = await request.json();
  // ... create product in database ...
  return Response.json({ success: true, created: body }, { status: 201 });
});
