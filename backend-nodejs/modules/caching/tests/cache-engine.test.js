import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CacheEngine } from '../src/core/CacheEngine.js';

describe('CacheEngine', () => {
  test('wrap() should cache expensive computation', async () => {
    const engine = new CacheEngine({ driver: 'memory', ttl: 10 });
    let computeCount = 0;

    const compute = async () => {
      computeCount++;
      return { total: 42 };
    };

    const res1 = await engine.wrap('calc:1', compute);
    const res2 = await engine.wrap('calc:1', compute);

    assert.equal(computeCount, 1);
    assert.deepEqual(res1, { total: 42 });
    assert.deepEqual(res2, { total: 42 });

    const stats = engine.getStats();
    assert.equal(stats.hits, 1);
    assert.equal(stats.misses, 1);
  });

  test('should serve stale data during SWR window', async () => {
    const engine = new CacheEngine({ driver: 'memory', ttl: 0.05, swr: 0.2 });
    await engine.set('swrKey', 'initialData');

    // Wait until TTL expires (60ms) but SWR (200ms) is active
    await new Promise((r) => setTimeout(r, 70));

    const record = await engine.get('swrKey');
    assert.notEqual(record, null);
    assert.equal(record.isStale, true);
    assert.equal(record.body, 'initialData');

    // Wait past SWR window
    await new Promise((r) => setTimeout(r, 200));
    const expiredRecord = await engine.get('swrKey');
    assert.equal(expiredRecord, null);
  });
});
