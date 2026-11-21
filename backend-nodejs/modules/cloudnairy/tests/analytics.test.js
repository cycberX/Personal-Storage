import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CloudinaryClient } from '../src/core/CloudinaryClient.js';
import { formatBytes, bytesToMB, bytesToGB } from '../src/utils/helpers.js';

describe('Cloudnairy SDK - Size & Storage Analytics', () => {
  const client = new CloudinaryClient('test_developer_token');

  test('formats bytes accurately across units', () => {
    const formattedB = formatBytes(500);
    assert.equal(formattedB.formatted, '500 Bytes');

    const formattedKB = formatBytes(2048);
    assert.equal(formattedKB.formatted, '2 KB');

    const formattedMB = formatBytes(10485760); // 10 MB
    assert.equal(formattedMB.formatted, '10 MB');
    assert.equal(formattedMB.inMB, 10);

    const formattedGB = formatBytes(5368709120); // 5 GB
    assert.equal(formattedGB.formatted, '5 GB');
    assert.equal(formattedGB.inGB, 5);

    assert.equal(bytesToMB(1048576), 1);
    assert.equal(bytesToGB(1073741824), 1);
  });

  test('retrieves account storage and bandwidth analytics', async () => {
    const usage = await client.getUsage();

    assert.ok(usage);
    assert.ok(usage.plan);
    assert.ok(usage.storage.usedBytes > 0);
    assert.ok(usage.storage.usedFormatted);
    assert.ok(usage.storage.limitBytes > 0);
    assert.ok(typeof usage.storage.usedPercent === 'number');
    assert.ok(usage.bandwidth.limitBytes > 0);
    assert.ok(usage.resourceCounts.total > 0);
    assert.ok(usage.resourceCounts.image >= 2);
  });

  test('performs single asset size analysis and optimization recommendations', async () => {
    const analysis = await client.analytics.getAssetSizeAnalysis('sample-images/hero-banner');

    assert.ok(analysis);
    assert.equal(analysis.publicId, 'sample-images/hero-banner');
    assert.equal(analysis.format, 'jpg');
    assert.equal(analysis.dimensions.width, 1920);
    assert.equal(analysis.dimensions.height, 1080);
    assert.ok(analysis.dimensions.megapixels > 2.0); // 1920x1080 = 2.07 MP
    assert.ok(analysis.size.bytes > 0);
    assert.ok(analysis.size.formatted.includes('MB'));
    assert.ok(analysis.optimization);
    assert.ok(analysis.optimization.recommendation);
  });

  test('computes aggregated folder size analytics', async () => {
    const folderAnalytics = await client.getFolderAnalytics('sample-images');

    assert.ok(folderAnalytics);
    assert.equal(folderAnalytics.folder, 'sample-images');
    assert.ok(folderAnalytics.fileCount >= 2);
    assert.ok(folderAnalytics.totalSize.bytes > 0);
    assert.ok(folderAnalytics.averageSize.bytes > 0);
    assert.ok(folderAnalytics.formatDistribution.jpg);
    assert.ok(folderAnalytics.formatDistribution.png);
    assert.ok(folderAnalytics.largestAsset);
    assert.ok(folderAnalytics.topHeaviestAssets.length >= 2);
  });

  test('identifies top heaviest assets eating storage quota', async () => {
    const heavyAssets = await client.getHeavyAssets({ limit: 3 });

    assert.ok(Array.isArray(heavyAssets));
    assert.ok(heavyAssets.length >= 2);
    assert.equal(heavyAssets[0].rank, 1);
    // Should be sorted descending by bytes
    assert.ok(heavyAssets[0].bytes >= heavyAssets[1].bytes);
    assert.ok(heavyAssets[0].formatted);
  });

  test('calculates optimization savings report', async () => {
    const savings = await client.analytics.calculateOptimizationSavings();

    assert.ok(savings);
    assert.ok(savings.scannedFiles > 0);
    assert.ok(savings.currentStorage.bytes > 0);
    assert.ok(savings.potentialSavings.bytes >= 0);
    assert.ok(savings.recommendedTransformations.length > 0);
  });

  test('generates printable ASCII analytics report', async () => {
    const reportText = await client.analytics.generateAnalyticsReport();

    assert.ok(typeof reportText === 'string');
    assert.ok(reportText.includes('CLOUDINARY STORAGE & SIZE ANALYTICS'));
    assert.ok(reportText.includes('Storage Used:'));
    assert.ok(reportText.includes('TOP 5 HEAVIEST ASSETS:'));
  });

  test('pings connection and reports status', async () => {
    const ping = await client.ping();
    assert.equal(ping.ok, true);
    assert.equal(ping.isTestMode, true);
    assert.ok(ping.cloudName);
  });
});
