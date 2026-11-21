import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CloudinaryClient, MultiAccountManager } from '../index.js';

describe('Cloudnairy SDK - Complete Delete Suite', () => {
  const client = new CloudinaryClient('test_developer_token');

  test('deletes a single asset by public_id', async () => {
    // 1. Upload
    await client.upload(Buffer.from('single delete test'), { public_id: 'test-single-del' });
    assert.equal(await client.exists('test-single-del'), true);

    // 2. Delete
    const res = await client.delete('test-single-del');
    assert.ok(res);
    assert.equal(res.deleted['test-single-del'], 'deleted');

    // 3. Verify
    assert.equal(await client.exists('test-single-del'), false);
  });

  test('batch deletes multiple assets with deleteMany', async () => {
    // 1. Upload 3 files
    const ids = ['batch-del-1', 'batch-del-2', 'batch-del-3'];
    for (const id of ids) {
      await client.upload(Buffer.from(`content for ${id}`), { public_id: id });
      assert.equal(await client.exists(id), true);
    }

    // 2. Batch delete
    const res = await client.deleteMany(ids);
    assert.ok(res);
    assert.equal(res.total_deleted, 3);
    for (const id of ids) {
      assert.equal(res.deleted[id], 'deleted');
      assert.equal(await client.exists(id), false);
    }
  });

  test('destroys asset immediately using Upload API destroy()', async () => {
    await client.upload(Buffer.from('destroy test content'), { public_id: 'asset-to-destroy' });
    assert.equal(await client.exists('asset-to-destroy'), true);

    const destroyRes = await client.destroy('asset-to-destroy');
    assert.ok(destroyRes);
    assert.equal(destroyRes.result, 'ok');

    assert.equal(await client.exists('asset-to-destroy'), false);
  });

  test('deletes assets matching a prefix with deleteByPrefix', async () => {
    // Upload under a temporary prefix
    const prefix = 'cleanup-temp-prefix/';
    await client.upload(Buffer.from('temp 1'), { public_id: `${prefix}item-1` });
    await client.upload(Buffer.from('temp 2'), { public_id: `${prefix}item-2` });

    assert.equal(await client.exists(`${prefix}item-1`), true);
    assert.equal(await client.exists(`${prefix}item-2`), true);

    const res = await client.deleteByPrefix(prefix);
    assert.ok(res);
    assert.equal(res.deleted_count >= 2, true);

    assert.equal(await client.exists(`${prefix}item-1`), false);
    assert.equal(await client.exists(`${prefix}item-2`), false);
  });

  test('deletes assets matching a tag with deleteByTag', async () => {
    const specialTag = 'delete-me-tag-99';
    await client.upload(Buffer.from('tagged 1'), { public_id: 'tagged-del-1', tags: [specialTag] });
    await client.upload(Buffer.from('tagged 2'), { public_id: 'tagged-del-2', tags: [specialTag] });

    assert.equal(await client.exists('tagged-del-1'), true);
    assert.equal(await client.exists('tagged-del-2'), true);

    const res = await client.deleteByTag(specialTag);
    assert.ok(res);
    assert.equal(res.deleted_count >= 2, true);

    assert.equal(await client.exists('tagged-del-1'), false);
    assert.equal(await client.exists('tagged-del-2'), false);
  });

  test('deletes folder and all contained assets with deleteFolder', async () => {
    const folder = 'user-data-folder-xyz';
    await client.upload(Buffer.from('folder file 1'), { public_id: `${folder}/doc-1` });
    await client.upload(Buffer.from('folder file 2'), { public_id: `${folder}/doc-2` });

    assert.equal(await client.exists(`${folder}/doc-1`), true);
    assert.equal(await client.exists(`${folder}/doc-2`), true);

    const res = await client.deleteFolder(folder);
    assert.ok(res);
    assert.ok(res.folder_result);

    assert.equal(await client.exists(`${folder}/doc-1`), false);
    assert.equal(await client.exists(`${folder}/doc-2`), false);
  });

  test('supports deletion in multi-account manager across accounts', async () => {
    const manager = new MultiAccountManager({
      tenantA: 'test_token_tenantA',
      tenantB: 'test_token_tenantB'
    });

    // Upload to tenantA
    await manager.get('tenantA').upload(Buffer.from('tenant asset'), { public_id: 'tenant-file-1' });
    assert.equal(await manager.get('tenantA').exists('tenant-file-1'), true);

    // Delete specifically from tenantA
    const delRes = await manager.deleteFrom('tenantA', 'tenant-file-1');
    assert.equal(delRes.deleted['tenant-file-1'], 'deleted');
    assert.equal(await manager.get('tenantA').exists('tenant-file-1'), false);

    // Upload asset to tenantB and delete across all accounts
    await manager.get('tenantB').upload(Buffer.from('tenantB asset'), { public_id: 'global-delete-asset' });
    const crossRes = await manager.deleteAcrossAllAccounts('global-delete-asset');
    assert.ok(crossRes.tenantA);
    assert.ok(crossRes.tenantB);
    assert.equal(crossRes.tenantB.deleted['global-delete-asset'], 'deleted');
    assert.equal(await manager.get('tenantB').exists('global-delete-asset'), false);
  });
});
