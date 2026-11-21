import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryStore } from '../src/stores/MemoryStore.js';

describe('MemoryStore', () => {
  test('should set and get values within TTL', async () => {
    const store = new MemoryStore({ defaultTtl: 10, cleanupIntervalMs: 0 });
    await store.set('key1', { message: 'hello' });

    const val = await store.get('key1');
    assert.deepEqual(val, { message: 'hello' });
  });

  test('should expire values after TTL', async () => {
    const store = new MemoryStore({ cleanupIntervalMs: 0 });
    await store.set('shortKey', 'temporary', { ttl: 0.05 }); // 50ms

    const before = await store.get('shortKey');
    assert.equal(before, 'temporary');

    await new Promise((r) => setTimeout(r, 70));

    const after = await store.get('shortKey');
    assert.equal(after, null);
  });

  test('should evict oldest item when maxSize is reached (LRU)', async () => {
    const store = new MemoryStore({ maxSize: 2, cleanupIntervalMs: 0 });
    await store.set('k1', 'val1');
    await store.set('k2', 'val2');

    // Access k1 to make it most recently used
    await store.get('k1');

    // Add k3 -> k2 should be evicted because k1 was touched
    await store.set('k3', 'val3');

    assert.equal(await store.get('k1'), 'val1');
    assert.equal(await store.get('k2'), null);
    assert.equal(await store.get('k3'), 'val3');
  });

  test('should invalidate items by tags', async () => {
    const store = new MemoryStore({ cleanupIntervalMs: 0 });
    await store.set('user:1', { name: 'Alice' }, { tags: ['users', 'tenant:A'] });
    await store.set('user:2', { name: 'Bob' }, { tags: ['users', 'tenant:B'] });
    await store.set('post:1', { title: 'First' }, { tags: ['posts', 'tenant:A'] });

    // Invalidate tenant:A
    const deleted = await store.deleteByTags(['tenant:A']);
    assert.equal(deleted, 2);

    assert.equal(await store.get('user:1'), null);
    assert.deepEqual(await store.get('user:2'), { name: 'Bob' });
    assert.equal(await store.get('post:1'), null);
  });

  test('should delete items by wildcard pattern', async () => {
    const store = new MemoryStore({ cleanupIntervalMs: 0 });
    await store.set('cache:GET:/api/products', [1, 2]);
    await store.set('cache:GET:/api/products/42', { id: 42 });
    await store.set('cache:GET:/api/users', [10]);

    const count = await store.deleteByPattern('cache:GET:/api/products*');
    assert.equal(count, 2);

    assert.equal(await store.get('cache:GET:/api/products'), null);
    assert.equal(await store.get('cache:GET:/api/products/42'), null);
    assert.deepEqual(await store.get('cache:GET:/api/users'), [10]);
  });
});
