import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs/promises';
import { TieredStore } from '../src/stores/TieredStore.js';

describe('TieredStore (L1 Memory + L2 File)', () => {
  const testDir = path.join(os.tmpdir(), `omnicache-tiered-test-${Date.now()}`);
  const store = new TieredStore({ dir: testDir });

  after(async () => {
    try {
      await fs.rm(testDir, { recursive: true, force: true });
    } catch {
      // Ignore
    }
  });

  test('should write to both tiers and hydrate L1 on L2 hit', async () => {
    await store.set('tieredKey', { status: 'active' });

    // 1. First get comes from L1 memory
    const val1 = await store.get('tieredKey');
    assert.deepEqual(val1, { status: 'active' });

    // 2. Clear L1 memory manually to simulate serverless cold-start or memory flush
    await store.l1.clear();

    // 3. Get should fall back to L2 disk and re-hydrate L1 memory
    const val2 = await store.get('tieredKey');
    assert.deepEqual(val2, { status: 'active' });

    // 4. Verify L1 was rehydrated
    const l1Val = await store.l1.get('tieredKey');
    assert.deepEqual(l1Val, { status: 'active' });
  });

  test('should delete from both tiers', async () => {
    await store.set('delKey', 'value');
    await store.delete('delKey');

    assert.equal(await store.get('delKey'), null);
    assert.equal(await store.l1.get('delKey'), null);
    assert.equal(await store.l2.get('delKey'), null);
  });
});
