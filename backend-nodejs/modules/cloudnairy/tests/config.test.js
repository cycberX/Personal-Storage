import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Config } from '../src/core/Config.js';
import { AuthenticationError } from '../src/core/Errors.js';
import { CloudinaryClient } from '../src/core/CloudinaryClient.js';

describe('Cloudnairy SDK - Configuration & Token Handling', () => {
  test('parses standard cloudinary:// URL', () => {
    const config = new Config('cloudinary://123456789:abcdef_secret@my-cloud-prod');
    assert.equal(config.cloudName, 'my-cloud-prod');
    assert.equal(config.apiKey, '123456789');
    assert.equal(config.apiSecret, 'abcdef_secret');
    assert.equal(config.isTestMode, false);
  });

  test('parses key:secret@cloud format', () => {
    const config = new Config('my_key:my_secret@awesome-cloud');
    assert.equal(config.cloudName, 'awesome-cloud');
    assert.equal(config.apiKey, 'my_key');
    assert.equal(config.apiSecret, 'my_secret');
  });

  test('parses cloud:key:secret format', () => {
    const config = new Config('cool-cloud:key123:sec456');
    assert.equal(config.cloudName, 'cool-cloud');
    assert.equal(config.apiKey, 'key123');
    assert.equal(config.apiSecret, 'sec456');
  });

  test('parses Base64 encoded token', () => {
    const raw = 'cloudinary://key99:secret99@base64cloud';
    const b64 = Buffer.from(raw).toString('base64');
    const config = new Config(b64);
    assert.equal(config.cloudName, 'base64cloud');
    assert.equal(config.apiKey, 'key99');
    assert.equal(config.apiSecret, 'secret99');
  });

  test('auto-detects developer test token and activates test mode', () => {
    const testTokens = [
      'test_developer_token_123',
      'mock_token_abc',
      'test_token',
      'developer_token_preview',
      'test-local-token'
    ];

    for (const token of testTokens) {
      const config = new Config(token);
      assert.equal(config.isTestMode, true, `Expected ${token} to activate test mode`);
      assert.ok(config.cloudName, 'cloudName should have default mock cloud name');
      assert.ok(config.apiKey, 'apiKey should have default mock key');
      assert.ok(config.apiSecret, 'apiSecret should have default mock secret');
    }
  });

  test('initializes from object with token field', () => {
    const client = new CloudinaryClient({ token: 'test_token_developer' });
    assert.equal(client.config.isTestMode, true);
    assert.ok(client.mockProvider, 'Mock provider should be active for test token');
  });

  test('initializes from explicit credentials object', () => {
    const client = new CloudinaryClient({
      cloudName: 'custom-cloud',
      apiKey: 'k1',
      apiSecret: 's1',
      uploadPreset: 'unsigned_preset'
    });
    assert.equal(client.config.cloudName, 'custom-cloud');
    assert.equal(client.config.apiKey, 'k1');
    assert.equal(client.config.apiSecret, 's1');
    assert.equal(client.config.uploadPreset, 'unsigned_preset');
    assert.equal(client.config.isTestMode, false);
  });

  test('throws AuthenticationError when no credentials or token are provided', () => {
    assert.throws(() => {
      new Config({});
    }, AuthenticationError);
  });
});
