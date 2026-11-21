import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { withCache } from '../src/middleware/serverless.js';
import { CacheEngine } from '../src/core/CacheEngine.js';

function createMockServerlessRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
    getHeader(k) {
      return this.headers[k.toLowerCase()];
    },
    getHeaders() {
      return { ...this.headers };
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
    send(data) {
      this.body = data;
      return this;
    },
    end() {
      return this;
    }
  };
  return res;
}

describe('withCache (Serverless / Vercel)', () => {
  test('should cache response and serve subsequent invocation from cache', async () => {
    const engine = new CacheEngine({ driver: 'memory' });
    let dbCalls = 0;

    const handler = async (req, res) => {
      dbCalls++;
      res.status(200).json({ users: ['Alice', 'Bob'] });
    };

    const cachedHandler = withCache(handler, { engine, ttl: 60 });

    // Invocation 1: MISS
    const req1 = { method: 'GET', url: '/api/users', headers: {} };
    const res1 = createMockServerlessRes();
    await cachedHandler(req1, res1);

    assert.equal(dbCalls, 1);
    assert.deepEqual(res1.body, { users: ['Alice', 'Bob'] });
    assert.equal(res1.getHeader('x-cache'), 'MISS');

    // Invocation 2: HIT
    const req2 = { method: 'GET', url: '/api/users', headers: {} };
    const res2 = createMockServerlessRes();
    await cachedHandler(req2, res2);

    // dbCalls MUST remain 1!
    assert.equal(dbCalls, 1);
    assert.equal(res2.getHeader('x-cache'), 'HIT');
    assert.deepEqual(res2.body, { users: ['Alice', 'Bob'] });
  });

  test('should return 304 Not Modified when client provides matching ETag', async () => {
    const engine = new CacheEngine({ driver: 'memory' });
    const handler = async (req, res) => {
      res.status(200).json({ message: 'cached content' });
    };

    const cachedHandler = withCache(handler, { engine, ttl: 60 });

    const req1 = { method: 'GET', url: '/api/data', headers: {} };
    const res1 = createMockServerlessRes();
    await cachedHandler(req1, res1);

    const etag = res1.getHeader('etag') || (await engine.get(engine.generateKey(req1))).etag;

    const req2 = { method: 'GET', url: '/api/data', headers: { 'if-none-match': etag } };
    const res2 = createMockServerlessRes();
    await cachedHandler(req2, res2);

    assert.equal(res2.statusCode, 304);
  });
});
