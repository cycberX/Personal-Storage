import { CloudinaryClient } from '../index.js';

async function runAnalyticsDemo() {
  console.log('========================================================');
  console.log('       Cloudnairy SDK: Size & Storage Analytics         ');
  console.log('========================================================\n');

  const client = new CloudinaryClient('test_developer_token');

  // 1. Account Usage Overview
  console.log('1. Account Usage Overview:');
  const usage = await client.getUsage();
  console.log(`   - Storage:         ${usage.storage.usedFormatted} used of ${usage.storage.limitFormatted}`);
  console.log(`   - Storage Free:    ${usage.storage.remainingFormatted} remaining`);
  console.log(`   - Bandwidth:       ${usage.bandwidth.usedFormatted} of ${usage.bandwidth.limitFormatted}`);
  console.log(`   - Transformations: ${usage.transformations.usedCount} of ${usage.transformations.limitCount}`);
  console.log(`   - Media Breakdown: ${usage.resourceCounts.image} images, ${usage.resourceCounts.video} videos, ${usage.resourceCounts.raw} raw\n`);

  // 2. Folder-Specific Size Breakdown
  console.log('2. Folder Analytics for "sample-images":');
  const folderData = await client.getFolderAnalytics('sample-images');
  console.log(`   - Files Count:     ${folderData.fileCount}`);
  console.log(`   - Total Size:      ${folderData.totalSize.formatted} (${folderData.totalSize.mb} MB)`);
  console.log(`   - Average File:    ${folderData.averageSize.formatted}`);
  console.log(`   - Format Breakdown:`);
  for (const [fmt, stat] of Object.entries(folderData.formatDistribution)) {
    console.log(`     * .${fmt.toUpperCase()}: ${stat.count} files (${stat.formatted}, ${stat.bytesPercent}% of folder)`);
  }
  console.log('');

  // 3. Heaviest Storage Consumers
  console.log('3. Top Heaviest Assets in Cloud:');
  const heavy = await client.getHeavyAssets({ limit: 3 });
  heavy.forEach((item) => {
    console.log(`   #${item.rank} [${item.formatted}] ${item.public_id} (${item.format})`);
  });
  console.log('');

  // 4. Optimization & Bandwidth Savings Projection
  console.log('4. Modern Format (WebP/AVIF) Optimization Savings Calculator:');
  const savings = await client.analytics.calculateOptimizationSavings();
  console.log(`   - Scanned Files:     ${savings.scannedFiles}`);
  console.log(`   - Unoptimized Files: ${savings.unoptimizedFilesCount}`);
  console.log(`   - Current Storage:   ${savings.currentStorage.formatted}`);
  console.log(`   - Potential Savings: ${savings.potentialSavings.formatted} (~${savings.potentialSavings.percent}%)`);
  console.log(`   - Recommendations:`);
  savings.recommendedTransformations.forEach((rec) => console.log(`     * ${rec}`));
  console.log('');

  // 5. Printable Executive Report
  console.log('5. Printable ASCII Summary Report:');
  const report = await client.analytics.generateAnalyticsReport();
  console.log(report);
}

runAnalyticsDemo().catch(console.error);
