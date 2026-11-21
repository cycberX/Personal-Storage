import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CloudinaryClient, MultiAccountManager } from '../index.js';

describe('Cloudnairy SDK - Multi-Account Management', () => {
  test('registers and manages multiple accounts via MultiAccountManager', () => {
    const manager = new MultiAccountManager({
      primary: 'test_token_primary',
      marketing: 'test_token_marketing',
      ugc: 'test_token_ugc'
    }, 'primary');

    assert.equal(manager.size, 3);
    assert.equal(manager.getDefaultName(), 'primary');
    assert.equal(manager.has('marketing'), true);
    assert.equal(manager.has('ugc'), true);

    const primaryClient = manager.get('primary');
    assert.ok(primaryClient);
    assert.equal(primaryClient.config.isTestMode, true);

    const marketingClient = manager.use('marketing');
    assert.ok(marketingClient);
  });

  test('dynamically switches accounts from unified CloudinaryClient', () => {
    const client = new CloudinaryClient({
      accounts: {
        prod: 'test_token_prod',
        staging: 'test_token_staging'
      },
      defaultAccount: 'prod'
    });

    assert.equal(client.accountManager.size, 2);

    // Default operations target 'prod'
    assert.equal(client.config.isTestMode, true);

    // Switch to staging
    const stagingClient = client.account('staging');
    assert.ok(stagingClient);

    // Register a third tenant account dynamically
    client.registerAccount('tenant_99', 'test_token_tenant99', { tags: ['tenant', 'eu-west'] });
    assert.equal(client.accountManager.size, 3);
    assert.ok(client.account('tenant_99'));
  });

  test('lists registered accounts with metadata', () => {
    const manager = new MultiAccountManager({
      acc1: 'test_token_1',
      acc2: 'test_token_2'
    });

    const accounts = manager.listAccounts();
    assert.equal(accounts.length, 2);
    assert.equal(accounts[0].name, 'acc1');
    assert.equal(accounts[0].isDefault, true);
    assert.equal(accounts[1].name, 'acc2');
  });

  test('cycles through accounts with round-robin routing', () => {
    const manager = new MultiAccountManager({
      a: 'test_token_a',
      b: 'test_token_b',
      c: 'test_token_c'
    });

    const r1 = manager.routeRoundRobin();
    const r2 = manager.routeRoundRobin();
    const r3 = manager.routeRoundRobin();
    const r4 = manager.routeRoundRobin();

    assert.equal(r1.name, 'a');
    assert.equal(r2.name, 'b');
    assert.equal(r3.name, 'c');
    assert.equal(r4.name, 'a'); // Wraps back to 'a'
  });

  test('routes to account with lowest storage usage', async () => {
    const manager = new MultiAccountManager({
      heavy: 'test_token_heavy',
      light: 'test_token_light'
    });

    // Add extra assets to 'heavy' account
    const heavyClient = manager.get('heavy');
    await heavyClient.upload(Buffer.alloc(1024 * 1024 * 10, 'x'), { public_id: 'heavy-file' });

    const selected = await manager.routeLowestUsage();
    assert.ok(selected);
    assert.equal(selected.name, 'light');
    assert.ok(selected.usedPercent <= 100);
  });

  test('handles failover upload across accounts', async () => {
    const manager = new MultiAccountManager({
      primary: 'test_token_p',
      fallback: 'test_token_f'
    });

    // Mock an intentional failure on primary
    const primaryClient = manager.get('primary');
    primaryClient.upload = async () => {
      const err = new Error('Primary Cloudinary Account rate-limited');
      err.statusCode = 429;
      throw err;
    };

    const res = await manager.uploadWithFailover(
      Buffer.from('failover buffer'),
      { public_id: 'failover-asset' },
      ['primary', 'fallback']
    );

    assert.equal(res.accountUsed, 'fallback');
    assert.equal(res.failedAttempts.length, 1);
    assert.equal(res.failedAttempts[0].name, 'primary');
    assert.ok(res.result.public_id.includes('failover-asset'));
  });

  test('calculates cross-account aggregate analytics and report', async () => {
    const manager = new MultiAccountManager({
      account_us: 'test_token_us',
      account_eu: 'test_token_eu'
    });

    const agg = await manager.getAggregateAnalytics();

    assert.equal(agg.totalAccounts, 2);
    assert.ok(agg.combined.storage.usedBytes > 0);
    assert.ok(agg.combined.storage.usedFormatted);
    assert.ok(agg.combined.totalResources > 0);
    assert.equal(agg.accounts.length, 2);

    const report = await manager.generateCrossAccountReport();
    assert.ok(report.includes('MULTI-ACCOUNT CLOUDINARY AGGREGATE REPORT'));
    assert.ok(report.includes('Total Accounts:        2'));
    assert.ok(report.includes('account_us'));
    assert.ok(report.includes('account_eu'));
  });
});
