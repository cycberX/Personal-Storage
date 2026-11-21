import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { StampedeLock } from '../src/core/StampedeLock.js';

describe('StampedeLock', () => {
  test('should execute fetcher once for simultaneous concurrent requests', async () => {
    const lock = new StampedeLock();
    let executions = 0;

    const expensiveFetch = async () => {
      executions++;
      await new Promise((r) => setTimeout(r, 40));
      return { result: 'database-data' };
    };

    // Trigger 10 concurrent requests simultaneously
    const promises = Array.from({ length: 10 }).map(() =>
      lock.acquire('shared-key', expensiveFetch)
    );

    const results = await Promise.all(promises);

    // All 10 requests should get the same data
    for (const res of results) {
      assert.deepEqual(res, { result: 'database-data' });
    }

    // Crucially: The expensive function was executed only once!
    assert.equal(executions, 1);
  });
});
