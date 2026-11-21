import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { generateETag, isFresh } from '../src/core/ETag.js';

describe('ETag & Freshness', () => {
  test('should generate weak ETag by default', () => {
    const body = { message: 'hello world' };
    const tag = generateETag(body);
    assert.ok(tag.startsWith('W/"'));
    assert.ok(tag.endsWith('"'));
  });

  test('should detect fresh request when If-None-Match matches', () => {
    const body = { id: 10 };
    const etag = generateETag(body);

    const reqHeaders = { 'if-none-match': etag };
    const resHeaders = { etag };

    assert.equal(isFresh(reqHeaders, resHeaders), true);
  });

  test('should detect stale request when If-None-Match does not match', () => {
    const reqHeaders = { 'if-none-match': 'W/"different-tag"' };
    const resHeaders = { etag: 'W/"actual-tag"' };

    assert.equal(isFresh(reqHeaders, resHeaders), false);
  });

  test('should return true when If-None-Match is *', () => {
    const reqHeaders = { 'if-none-match': '*' };
    const resHeaders = { etag: 'W/"any-tag"' };

    assert.equal(isFresh(reqHeaders, resHeaders), true);
  });
});
