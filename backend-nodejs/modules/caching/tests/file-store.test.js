import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs/promises';
import { FileStore } from '../src/stores/FileStore.js';

describe('FileStore', () => {
  const testDir = path.join(os.tmpdir(), `omnicache-test-${Date.now()}`);
  const store = new FileStore({ dir: testDir });

  after(async () => {
    try {
      await fs.rm(testDir, { recursive: true, force: true });
    } catch {
      // Ignore
    }
  });

  test('should set and get values from disk', async () => {
    await store.set('fileKey1', { count: 99 });
    const val = await store.get('fileKey1');
    assert.deepEqual(val, { count: 99 });
  });

  test('should expire items based on TTL', async () => {
    await store.set('expireFile', 'temp', { ttl: 0.05 });
    const before = await store.get('expireFile');
    assert.equal(before, 'temp');

    await new Promise((r) => setTimeout(r, 70));
    const after = await store.get('expireFile');
    assert.equal(after, null);
  });

  test('should delete by wildcard pattern', async () => {
    await store.set('cache:GET:/api/items', [1]);
    await store.set('cache:GET:/api/items/2', { id: 2 });
    await store.set('cache:GET:/api/other', { id: 3 });

    const deleted = await store.deleteByPattern('cache:GET:/api/items*');
    assert.equal(deleted, 2);

    assert.equal(await store.get('cache:GET:/api/items'), null);
    assert.equal(await store.get('cache:GET:/api/items/2'), null);
    assert.notEqual(await store.get('cache:GET:/api/other'), null);
  });

  test('should delete by tags', async () => {
    await store.set('item:1', 'a', { tags: ['group1'] });
    await store.set('item:2', 'b', { tags: ['group1', 'group2'] });
    await store.set('item:3', 'c', { tags: ['group2'] });

    const deleted = await store.deleteByTags(['group1']);
    assert.equal(deleted, 2);

    assert.equal(await store.get('item:1'), null);
    assert.equal(await store.get('item:2'), null);
    assert.equal(await store.get('item:3'), 'c');
  });
});
