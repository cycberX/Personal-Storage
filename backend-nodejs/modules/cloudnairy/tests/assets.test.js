import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CloudinaryClient } from '../src/core/CloudinaryClient.js';

describe('Cloudnairy SDK - Asset Retrieval & URL Generation', () => {
  const client = new CloudinaryClient('test_token_developer');

  test('retrieves seeded mock asset details', async () => {
    const asset = await client.get('sample-images/hero-banner');
    assert.ok(asset);
    assert.equal(asset.public_id, 'sample-images/hero-banner');
    assert.equal(asset.format, 'jpg');
    assert.equal(asset.width, 1920);
    assert.equal(asset.height, 1080);
    assert.ok(asset.bytes > 0);
  });

  test('checks if asset exists', async () => {
    const existsTrue = await client.exists('sample-images/hero-banner');
    assert.equal(existsTrue, true);

    const existsFalse = await client.exists('non-existent-image-id-999');
    assert.equal(existsFalse, false);
  });

  test('lists assets filtered by prefix', async () => {
    const res = await client.list({ prefix: 'sample-images/' });
    assert.ok(res.resources);
    assert.ok(res.resources.length >= 2);
    for (const item of res.resources) {
      assert.ok(item.public_id.startsWith('sample-images/'));
    }
  });

  test('lists assets by folder', async () => {
    const res = await client.assets.listByFolder('sample-images');
    assert.ok(res.resources.length >= 2);
  });

  test('deletes asset', async () => {
    // First upload an asset to delete
    await client.upload(Buffer.from('to delete'), { public_id: 'temp-to-delete' });
    const existsBefore = await client.exists('temp-to-delete');
    assert.equal(existsBefore, true);

    const delRes = await client.delete('temp-to-delete');
    assert.equal(delRes.result, 'ok');

    const existsAfter = await client.exists('temp-to-delete');
    assert.equal(existsAfter, false);
  });

  test('generates optimized delivery URL with transformations', () => {
    const url = client.url('sample-images/hero-banner', {
      width: 800,
      height: 600,
      crop: 'fill',
      gravity: 'face',
      quality: 'auto',
      autoFormat: true,
      format: 'webp'
    });

    assert.ok(url.startsWith('https://res.cloudinary.com/test-developer-cloud/image/upload/'));
    assert.ok(url.includes('w_800'));
    assert.ok(url.includes('h_600'));
    assert.ok(url.includes('c_fill'));
    assert.ok(url.includes('g_face'));
    assert.ok(url.includes('q_auto'));
    assert.ok(url.endsWith('sample-images/hero-banner.webp'));
  });

  test('generates specialized thumbnail and avatar URLs', () => {
    const thumbUrl = client.urls.thumbnail('profile-user', 250);
    assert.ok(thumbUrl.includes('w_250,h_250,c_thumb,g_auto'));

    const avatarUrl = client.urls.avatar('profile-user', 180);
    assert.ok(avatarUrl.includes('w_180,h_180,c_thumb,g_face,r_max'));
  });
});
