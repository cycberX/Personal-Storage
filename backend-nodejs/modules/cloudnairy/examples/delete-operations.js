import { CloudinaryClient } from '../index.js';

async function main() {
  console.log('========================================================');
  console.log('      Cloudnairy SDK: Complete Deletion Suite Demo      ');
  console.log('========================================================\n');

  const client = new CloudinaryClient('test_developer_token');

  // 1. Single Asset Deletion
  console.log('1. Single Asset Delete:');
  await client.upload(Buffer.from('single-file'), { public_id: 'temp-single-photo' });
  console.log('   - Uploaded: temp-single-photo (Exists: true)');
  
  const delSingle = await client.delete('temp-single-photo');
  console.log('   - Delete result:', delSingle.deleted);
  console.log('   - Exists after delete:', await client.exists('temp-single-photo'), '\n');

  // 2. Batch Deletion (deleteMany)
  console.log('2. Batch Deletion (deleteMany):');
  const batchIds = ['batch-doc-1', 'batch-doc-2', 'batch-doc-3'];
  for (const id of batchIds) {
    await client.upload(Buffer.from(`file ${id}`), { public_id: id });
  }
  console.log(`   - Uploaded 3 files: ${batchIds.join(', ')}`);

  const batchDel = await client.deleteMany(batchIds);
  console.log(`   - Deleted ${batchDel.total_deleted} assets in batch:`, batchDel.deleted, '\n');

  // 3. Fast Upload API Immediate Destruction (destroy)
  console.log('3. Immediate Destroy via Upload API:');
  await client.upload(Buffer.from('sensitive-data'), { public_id: 'secret-auth-token-doc' });
  console.log('   - Uploaded secret-auth-token-doc');

  const destroyRes = await client.destroy('secret-auth-token-doc', { invalidate: true });
  console.log('   - Destroy Result:', destroyRes.result);
  console.log('   - Exists after destroy:', await client.exists('secret-auth-token-doc'), '\n');

  // 4. Prefix Deletion (deleteByPrefix)
  console.log('4. Prefix Deletion (deleteByPrefix):');
  await client.upload(Buffer.from('cache 1'), { public_id: 'temporary-cache/file-a' });
  await client.upload(Buffer.from('cache 2'), { public_id: 'temporary-cache/file-b' });
  console.log('   - Uploaded 2 files under prefix "temporary-cache/"');

  const prefixDel = await client.deleteByPrefix('temporary-cache/');
  console.log(`   - Deleted ${prefixDel.deleted_count} assets matching prefix "temporary-cache/"\n`);

  // 5. Tag Deletion (deleteByTag)
  console.log('5. Tag Deletion (deleteByTag):');
  await client.upload(Buffer.from('tagged 1'), { public_id: 'item-tagged-1', tags: ['marked-for-removal'] });
  await client.upload(Buffer.from('tagged 2'), { public_id: 'item-tagged-2', tags: ['marked-for-removal'] });
  console.log('   - Uploaded 2 assets tagged "marked-for-removal"');

  const tagDel = await client.deleteByTag('marked-for-removal');
  console.log(`   - Deleted ${tagDel.deleted_count} assets matching tag "marked-for-removal"\n`);

  // 6. Folder Deletion (deleteFolder)
  console.log('6. Folder Deletion (deleteFolder):');
  await client.upload(Buffer.from('f1'), { public_id: 'campaign-2025/banner-1' });
  await client.upload(Buffer.from('f2'), { public_id: 'campaign-2025/banner-2' });
  console.log('   - Uploaded 2 assets under folder "campaign-2025"');

  const folderDel = await client.deleteFolder('campaign-2025');
  console.log('   - Folder deleted successfully:', folderDel.folder_result);
  console.log('   - Exists check inside folder:', await client.exists('campaign-2025/banner-1'), '\n');

  console.log('All deletion operations executed successfully!');
}

main().catch(console.error);
