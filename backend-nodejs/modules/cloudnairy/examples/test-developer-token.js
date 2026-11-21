import { CloudinaryClient } from '../index.js';

/**
 * Developer Test Mode Example
 * 
 * Simply supply any test token string, like:
 * - "test_developer_token"
 * - "mock_token"
 * - { token: "test_token" }
 * 
 * The SDK will automatically detect test mode, spin up the in-memory mock engine,
 * and provide 100% offline upload, get, transformation, and size analytics capabilities!
 */
async function testDeveloperFlow() {
  console.log('====================================================');
  console.log('     Cloudnairy SDK: Single Developer Test Token     ');
  console.log('====================================================\n');

  // Developer provides ONLY a token:
  const token = 'test_developer_token_2026';
  const client = new CloudinaryClient(token);

  console.log(`[Config] Initialized with token: "${token}"`);
  console.log(`[Config] Test Mode:              ${client.config.isTestMode}`);
  console.log(`[Config] Mock Cloud Name:        ${client.config.cloudName}\n`);

  // Verify ping
  const ping = await client.ping();
  console.log(`[Status] Connection Ping: ${ping.ok ? 'SUCCESS' : 'FAILED'} (${ping.plan})\n`);

  // Test 1: Uploading without any external API calls
  console.log('[Action 1] Uploading in-memory test asset...');
  const uploaded = await client.upload(Buffer.from('hello test developer!'), {
    public_id: 'dev-profile-pic',
    folder: 'users/123',
    tags: ['dev', 'test', 'profile']
  });
  console.log(` -> Uploaded:   ${uploaded.public_id}`);
  console.log(` -> Secure URL: ${uploaded.secure_url}`);
  console.log(` -> Bytes:      ${uploaded.bytes} bytes\n`);

  // Test 2: Retrieving asset
  console.log('[Action 2] Fetching uploaded asset...');
  const fetched = await client.get('users/123/dev-profile-pic');
  console.log(` -> Found:      ${fetched.public_id}`);
  console.log(` -> Tags:       ${fetched.tags.join(', ')}\n`);

  // Test 3: Account Size Analytics in Test Mode
  console.log('[Action 3] Inspecting Size & Storage Analytics in Test Mode...');
  const usage = await client.getUsage();
  console.log(` -> Plan:            ${usage.plan}`);
  console.log(` -> Total Storage:   ${usage.storage.usedFormatted} (${usage.storage.usedPercent}% used)`);
  console.log(` -> Total Bandwidth: ${usage.bandwidth.usedFormatted}`);
  console.log(` -> Total Assets:    ${usage.resourceCounts.total} resources stored\n`);

  console.log('Test completed successfully with zero Cloudinary setup required!');
}

testDeveloperFlow().catch(console.error);
