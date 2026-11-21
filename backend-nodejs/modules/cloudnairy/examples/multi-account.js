import { CloudinaryClient, MultiAccountManager } from '../index.js';

async function main() {
  console.log('====================================================');
  console.log('    Cloudnairy SDK: Multi-Account Management        ');
  console.log('====================================================\n');

  // 1. Initialize with multiple accounts (e.g., SaaS tenants, departments, or regions)
  const client = new CloudinaryClient({
    accounts: {
      marketing: 'test_token_marketing',
      ugc: 'test_token_ugc',
      enterprise: 'test_token_enterprise'
    },
    defaultAccount: 'marketing'
  });

  console.log('1. Registered Accounts:');
  client.listAccounts().forEach((acc) => {
    console.log(`   - ${acc.name} (Cloud: ${acc.cloudName})${acc.isDefault ? ' [DEFAULT]' : ''}`);
  });
  console.log('');

  // 2. Upload to specific accounts using .account(name)
  console.log('2. Uploading assets to specific accounts:');
  const marketingUpload = await client.account('marketing').upload(Buffer.from('marketing banner'), {
    public_id: 'spring-sale-banner',
    folder: 'campaigns'
  });
  console.log(`   [marketing] Uploaded:  ${marketingUpload.public_id} (${marketingUpload.secure_url})`);

  const ugcUpload = await client.account('ugc').upload(Buffer.from('user selfie photo'), {
    public_id: 'avatar-user-402',
    folder: 'avatars'
  });
  console.log(`   [ugc]       Uploaded:  ${ugcUpload.public_id} (${ugcUpload.secure_url})\n`);

  // 3. Dynamic account registration
  console.log('3. Registering a new dynamic tenant account:');
  client.registerAccount('tenant_customer_9', 'test_token_tenant9', {
    tags: ['premium', 'eu-central']
  });
  console.log(`   Total accounts now: ${client.accountManager.size}\n`);

  // 4. Intelligent Smart Routing: Route to Account with Lowest Storage Usage
  console.log('4. Smart Routing to Account with Lowest Storage:');
  const bestAccount = await client.accountManager.routeLowestUsage();
  console.log(`   -> Routed to: "${bestAccount.name}" (Current storage usage: ${bestAccount.usedPercent}%)\n`);

  // 5. Automatic Failover Upload
  console.log('5. Demonstrating Automatic Failover:');
  const failoverRes = await client.accountManager.uploadWithFailover(
    Buffer.from('critical failover asset'),
    { public_id: 'critical-doc' },
    ['enterprise', 'ugc']
  );
  console.log(`   -> Upload successfully completed using account: "${failoverRes.accountUsed}"\n`);

  // 6. Cross-Account Aggregate Analytics & Report
  console.log('6. Cross-Account Aggregate Usage Report:');
  const report = await client.accountManager.generateCrossAccountReport();
  console.log(report);
}

main().catch(console.error);
