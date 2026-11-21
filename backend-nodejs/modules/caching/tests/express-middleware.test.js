import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { cacheMiddleware } from '../src/middleware/express.js';
import { CacheEngine } from '../src/core/CacheEngine.js';

function createMockExpressContext(reqOverrides = {}) {
  const req = {
    method: 'GET',
    url: '/api/items',
    originalUrl: '/api/items',
    headers: {},
    ...reqOverrides
  };

  const res = new EventEmitter();
  res.statusCode = 200;
  res.headers = {};
  res.body = null;
  res.finished = false;

  res.setHeader = function (k, v) {
    res.headers[k.toLowerCase()] = v;
  };
  res.getHeader = function (k) {
    return res.headers[k.toLowerCase()];
  };
  res.getHeaders = function () {
    return { ...res.headers };
  };
  res.status = function (code) {
    res.statusCode = code;
    return res;
  };
  res.send = function (body) {
    res.body = body;
    res.emit('finish');
    return res;
  };
  res.json = function (json) {
    res.body = json;
    res.emit('finish');
    return res;
  };
  res.end = function () {
    res.emit('finish');
    return res;
  };

  return { req, res };
}

describe('cacheMiddleware (Express / Node)', () => {
  test('should handle MISS, cache the response, and serve HIT on subsequent request', async () => {
    const engine = new CacheEngine({ driver: 'memory' });
    const middleware = cacheMiddleware({ engine, ttl: 60 });

    // Request 1: Cache MISS
    const ctx1 = createMockExpressContext();
    let handler1Executed = false;

    await middleware(ctx1.req, ctx1.res, () => {
      handler1Executed = true;
      ctx1.res.json({ id: 1, name: 'Sample Item' });
    });

    assert.equal(handler1Executed, true);
    assert.equal(ctx1.res.getHeader('x-cache'), 'MISS');
    assert.ok(ctx1.res.getHeader('cache-control').includes('s-maxage=60'));
    assert.ok(ctx1.res.getHeader('vercel-cdn-cache-control').includes('max-age=60'));

    // Wait a tick for async cache write
    await new Promise((r) => setTimeout(r, 20));

    // Request 2: Cache HIT
    const ctx2 = createMockExpressContext();
    let handler2Executed = false;

    await middleware(ctx2.req, ctx2.res, () => {
      handler2Executed = true;
      ctx2.res.json({ id: 999, name: 'Should not run' });
    });

    // Handler should NOT run because cache satisfied it!
    assert.equal(handler2Executed, false);
    assert.equal(ctx2.res.getHeader('x-cache'), 'HIT');
    assert.deepEqual(ctx2.res.body, { id: 1, name: 'Sample Item' });
    assert.ok(ctx2.res.getHeader('etag'));
  });

  test('should return 304 Not Modified when client If-None-Match matches', async () => {
    const engine = new CacheEngine({ driver: 'memory' });
    const middleware = cacheMiddleware({ engine, ttl: 60 });

    // 1. Prime cache
    const ctx1 = createMockExpressContext();
    await middleware(ctx1.req, ctx1.res, () => {
      ctx1.res.json({ item: 'data' });
    });
    await new Promise((r) => setTimeout(r, 20));

    const etag = (await engine.get(engine.generateKey(ctx1.req))).etag;

    // 2. Request with matching ETag
    const ctx2 = createMockExpressContext({
      headers: { 'if-none-match': etag }
    });

    await middleware(ctx2.req, ctx2.res, () => {
      assert.fail('Should not call next() on 304');
    });

    assert.equal(ctx2.res.statusCode, 304);
    assert.equal(ctx2.res.getHeader('x-cache'), 'HIT');
  });

  test('should automatically invalidate cache on mutation (POST/DELETE)', async () => {
    const engine = new CacheEngine({ driver: 'memory' });
    const middleware = cacheMiddleware({ engine, ttl: 60 });

    // 1. Prime GET /api/items cache
    const ctxGet = createMockExpressContext({ method: 'GET', url: '/api/items' });
    await middleware(ctxGet.req, ctxGet.res, () => {
      ctxGet.res.json(['item1', 'item2']);
    });
    await new Promise((r) => setTimeout(r, 20));

    const cachedBefore = await engine.get(engine.generateKey(ctxGet.req));
    assert.notEqual(cachedBefore, null);

    // 2. Mutation: POST /api/items
    const ctxPost = createMockExpressContext({ method: 'POST', url: '/api/items' });
    await middleware(ctxPost.req, ctxPost.res, () => {
      ctxPost.res.status(201).json({ success: true });
    });
    await new Promise((r) => setTimeout(r, 30));

    // 3. GET cache should be purged!
    const cachedAfter = await engine.get(engine.generateKey(ctxGet.req));
    assert.equal(cachedAfter, null);
  });
});
