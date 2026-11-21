import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { KeyGenerator } from '../src/core/KeyGenerator.js';

describe('KeyGenerator', () => {
  const kg = new KeyGenerator();

  test('should generate identical keys regardless of query parameter ordering', () => {
    const req1 = { method: 'GET', url: '/api/search?b=2&a=1' };
    const req2 = { method: 'GET', url: '/api/search?a=1&b=2' };

    const key1 = kg.generate(req1);
    const key2 = kg.generate(req2);

    assert.equal(key1, key2);
    assert.equal(key1, 'omnicache:GET:/api/search?a=1&b=2');
  });

  test('should strip tracking parameters (utm, fbclid)', () => {
    const req = { method: 'GET', url: '/api/products?id=123&utm_source=twitter&fbclid=xyz' };
    const key = kg.generate(req);

    assert.equal(key, 'omnicache:GET:/api/products?id=123');
  });

  test('should support header variation', () => {
    const kgVary = new KeyGenerator({ varyBy: ['accept-language'] });
    const reqEn = { method: 'GET', url: '/api/info', headers: { 'accept-language': 'en' } };
    const reqFr = { method: 'GET', url: '/api/info', headers: { 'accept-language': 'fr' } };

    const keyEn = kgVary.generate(reqEn);
    const keyFr = kgVary.generate(reqFr);

    assert.notEqual(keyEn, keyFr);
    assert.ok(keyEn.includes('accept-language=en'));
    assert.ok(keyFr.includes('accept-language=fr'));
  });

  test('should generate key from Web Fetch Request', () => {
    const req = new Request('https://example.com/api/posts?sort=desc&page=1');
    const key = kg.generate(req);

    assert.equal(key, 'omnicache:GET:/api/posts?page=1&sort=desc');
  });
});
