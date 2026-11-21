import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { withEdgeCache } from '../src/middleware/webFetch.js';
import { CacheEngine } from '../src/core/CacheEngine.js';

describe('withEdgeCache (Web Standard Fetch / Next.js App Router)', () => {
  test('should cache Response and return HIT on next request', async () => {
    const engine = new CacheEngine({ driver: 'memory' });
    let computeCount = 0;

    const handler = async (req) => {
      computeCount++;
      return Response.json({ score: 100, count: computeCount });
    };

    const cachedHandler = withEdgeCache(handler, { engine, ttl: 60 });

    // Request 1: MISS
    const req1 = new Request('https://my-app.vercel.app/api/score');
    const res1 = await cachedHandler(req1);
    const data1 = await res1.json();

    assert.equal(computeCount, 1);
    assert.deepEqual(data1, { score: 100, count: 1 });
    assert.equal(res1.headers.get('x-cache'), 'MISS');
    assert.ok(res1.headers.get('cache-control').includes('s-maxage=60'));
    assert.ok(res1.headers.get('vercel-cdn-cache-control').includes('max-age=60'));

    // Request 2: HIT
    const req2 = new Request('https://my-app.vercel.app/api/score');
    const res2 = await cachedHandler(req2);
    const data2 = await res2.json();

    // Must NOT compute again
    assert.equal(computeCount, 1);
    assert.deepEqual(data2, { score: 100, count: 1 });
    assert.equal(res2.headers.get('x-cache'), 'HIT');
  });

  test('should return 304 Not Modified on matching If-None-Match', async () => {
    const engine = new CacheEngine({ driver: 'memory' });
    const handler = async () => Response.json({ test: true });
    const cachedHandler = withEdgeCache(handler, { engine, ttl: 60 });

    const req1 = new Request('https://my-app.vercel.app/api/check');
    const res1 = await cachedHandler(req1);
    const etag = res1.headers.get('etag');

    const req2 = new Request('https://my-app.vercel.app/api/check', {
      headers: { 'If-None-Match': etag }
    });
    const res2 = await cachedHandler(req2);

    assert.equal(res2.status, 304);
  });
});
