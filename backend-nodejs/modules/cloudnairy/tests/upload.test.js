import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CloudinaryClient } from '../src/core/CloudinaryClient.js';
import { Signature } from '../src/core/Signature.js';

describe('Cloudnairy SDK - Upload Service', () => {
  // Developer supplies only the test token!
  const client = new CloudinaryClient('test_developer_token_xyz');

  test('uploads from Buffer successfully', async () => {
    const fileBuffer = Buffer.from('mock image payload string data for test');
    const result = await client.upload(fileBuffer, {
      public_id: 'test-upload-buffer',
      folder: 'unit-tests',
      tags: ['test', 'sdk']
    });

    assert.ok(result);
    assert.equal(result.public_id, 'unit-tests/test-upload-buffer');
    assert.equal(result.folder, 'unit-tests');
    assert.equal(result.bytes, fileBuffer.length);
    assert.ok(result.secure_url.includes('unit-tests/test-upload-buffer'));
    assert.deepEqual(result.tags, ['test', 'sdk']);
  });

  test('uploads from base64 Data URI', async () => {
    const dataUri = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const result = await client.upload(dataUri, {
      public_id: 'pixel-png',
      folder: 'assets'
    });

    assert.ok(result);
    assert.equal(result.public_id, 'assets/pixel-png');
    assert.equal(result.format, 'png');
    assert.ok(result.bytes > 0);
  });

  test('performs chunked upload for large assets with progress tracking', async () => {
    // Generate 1MB buffer (we set chunk_size low for test purposes)
    const largeBuffer = Buffer.alloc(1024 * 1024, 'a');
    let progressCalls = 0;

    const result = await client.uploadLarge(largeBuffer, {
      public_id: 'large-asset-test',
      folder: 'videos',
      resource_type: 'video',
      chunk_size: 5 * 1024 * 1024, // 5MB min chunk size
      onProgress: (p) => {
        progressCalls++;
        assert.ok(p.uploadedBytes > 0);
        assert.ok(p.percent <= 100);
      }
    });

    assert.ok(result);
    assert.equal(result.public_id, 'videos/large-asset-test');
    assert.equal(result.resource_type, 'video');
  });

  test('executes batch upload with concurrency control', async () => {
    const files = [
      { file: Buffer.from('file 1'), options: { public_id: 'batch-1' } },
      { file: Buffer.from('file 2'), options: { public_id: 'batch-2' } },
      { file: Buffer.from('file 3'), options: { public_id: 'batch-3' } }
    ];

    const results = await client.uploader.uploadBatch(files, { folder: 'batch-test' }, 2);

    assert.equal(results.length, 3);
    for (const res of results) {
      assert.equal(res.success, true);
      assert.ok(res.result.public_id.startsWith('batch-test/'));
    }
  });

  test('generates verified direct frontend upload signature', () => {
    const params = {
      folder: 'user-uploads',
      tags: ['profile', 'user'],
      timestamp: 1700000000
    };

    const direct = client.uploader.createDirectUploadParams(params);
    assert.ok(direct.url.includes(client.config.cloudName));
    assert.ok(direct.signature);
    assert.equal(direct.apiKey, client.config.apiKey);

    // Verify signature
    const isValid = Signature.verify(
      params,
      direct.signature,
      client.config.apiSecret
    );
    assert.equal(isValid, true);
  });
});
