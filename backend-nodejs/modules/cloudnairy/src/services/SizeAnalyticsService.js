import { formatBytes, bytesToMB, bytesToGB } from '../utils/helpers.js';
import { AnalyticsError } from '../core/Errors.js';

/**
 * Comprehensive Size and Storage Analytics Service for Cloudinary
 */
export class SizeAnalyticsService {
  /**
   * @param {import('../core/Config.js').Config} config
   * @param {import('../core/HttpClient.js').HttpClient} httpClient
   * @param {import('./AssetService.js').AssetService} assetService
   * @param {import('../test-utils/MockCloudinaryProvider.js').MockCloudinaryProvider} [mockProvider]
   */
  constructor(config, httpClient, assetService, mockProvider = null) {
    this.config = config;
    this.httpClient = httpClient;
    this.assetService = assetService;
    this.mockProvider = mockProvider;
  }

  /**
   * Get high-level account usage analytics (storage, bandwidth, transformations, credits)
   *
   * @param {string} [date] - Optional date (YYYY-MM-DD) for historical usage
   * @returns {Promise<AccountUsageAnalytics>}
   */
  async getAccountUsage(date = null) {
    try {
      const endpoint = date ? `/usage?date=${date}` : '/usage';
      const raw = await this.httpClient.request(endpoint, { method: 'GET' });

      const storageUsage = raw.storage?.usage || 0;
      const storageLimit = raw.storage?.limit || (25 * 1024 * 1024 * 1024); // 25 GB default
      const bandwidthUsage = raw.bandwidth?.usage || 0;
      const bandwidthLimit = raw.bandwidth?.limit || (25 * 1024 * 1024 * 1024);

      const storageFormatted = formatBytes(storageUsage);
      const storageLimitFormatted = formatBytes(storageLimit);
      const bandwidthFormatted = formatBytes(bandwidthUsage);
      const bandwidthLimitFormatted = formatBytes(bandwidthLimit);

      const storageRemainingBytes = Math.max(0, storageLimit - storageUsage);
      const bandwidthRemainingBytes = Math.max(0, bandwidthLimit - bandwidthUsage);

      return {
        plan: raw.plan || 'Standard',
        lastUpdated: raw.last_updated || new Date().toISOString(),
        storage: {
          usedBytes: storageUsage,
          usedFormatted: storageFormatted.formatted,
          usedMB: storageFormatted.inMB,
          usedGB: storageFormatted.inGB,
          limitBytes: storageLimit,
          limitFormatted: storageLimitFormatted.formatted,
          remainingBytes: storageRemainingBytes,
          remainingFormatted: formatBytes(storageRemainingBytes).formatted,
          usedPercent: parseFloat((raw.storage?.used_percent || ((storageUsage / storageLimit) * 100)).toFixed(2)),
          creditsUsage: raw.storage?.credits_usage || 0
        },
        bandwidth: {
          usedBytes: bandwidthUsage,
          usedFormatted: bandwidthFormatted.formatted,
          usedMB: bandwidthFormatted.inMB,
          usedGB: bandwidthFormatted.inGB,
          limitBytes: bandwidthLimit,
          limitFormatted: bandwidthLimitFormatted.formatted,
          remainingBytes: bandwidthRemainingBytes,
          remainingFormatted: formatBytes(bandwidthRemainingBytes).formatted,
          usedPercent: parseFloat((raw.bandwidth?.used_percent || ((bandwidthUsage / bandwidthLimit) * 100)).toFixed(2)),
          creditsUsage: raw.bandwidth?.credits_usage || 0
        },
        transformations: {
          usedCount: raw.transformations?.usage || 0,
          limitCount: raw.transformations?.limit || 25000,
          usedPercent: parseFloat((raw.transformations?.used_percent || 0).toFixed(2)),
          creditsUsage: raw.transformations?.credits_usage || 0
        },
        objects: {
          usedCount: raw.objects?.usage || 0,
          limitCount: raw.objects?.limit || 25000,
          usedPercent: parseFloat((raw.objects?.used_percent || 0).toFixed(2))
        },
        credits: {
          used: raw.credits?.usage || 0,
          limit: raw.credits?.limit || 25,
          usedPercent: parseFloat((raw.credits?.used_percent || 0).toFixed(2))
        },
        resourceCounts: {
          image: raw.resources?.image || 0,
          video: raw.resources?.video || 0,
          raw: raw.resources?.raw || 0,
          total: (raw.resources?.image || 0) + (raw.resources?.video || 0) + (raw.resources?.raw || 0)
        },
        mediaLimits: raw.media_limits || {}
      };
    } catch (err) {
      throw new AnalyticsError(`Failed to retrieve account usage analytics: ${err.message}`, err);
    }
  }

  /**
   * Analyze size and compression efficiency for a single asset
   *
   * @param {string} publicId
   * @param {object} [options={}]
   * @returns {Promise<AssetSizeAnalysis>}
   */
  async getAssetSizeAnalysis(publicId, options = {}) {
    const asset = await this.assetService.get(publicId, options);
    const bytes = asset.bytes || 0;
    const sizeInfo = formatBytes(bytes);

    const width = asset.width || 0;
    const height = asset.height || 0;
    const totalPixels = width * height;
    const megapixels = totalPixels > 0 ? parseFloat((totalPixels / 1000000).toFixed(2)) : 0;
    const bytesPerPixel = totalPixels > 0 ? parseFloat((bytes / totalPixels).toFixed(3)) : null;

    // Optimization score and potential savings
    let estimatedOptimizedBytes = bytes;
    let recommendation = 'Asset is well optimized.';

    const format = (asset.format || '').toLowerCase();
    if (format === 'png' && bytes > 500000) {
      // Large PNG -> WebP / AVIF typically saves ~60%
      estimatedOptimizedBytes = Math.floor(bytes * 0.4);
      recommendation = 'Convert from PNG to WebP or AVIF using f_auto to reduce file size by ~60%.';
    } else if ((format === 'jpg' || format === 'jpeg') && bytes > 1000000) {
      // Large JPEG -> AVIF / q_auto typically saves ~40%
      estimatedOptimizedBytes = Math.floor(bytes * 0.6);
      recommendation = 'Apply q_auto and modern delivery format (f_auto) to reduce size by ~40%.';
    }

    const potentialSavingsBytes = Math.max(0, bytes - estimatedOptimizedBytes);

    return {
      publicId: asset.public_id,
      format: asset.format,
      resourceType: asset.resource_type,
      dimensions: {
        width,
        height,
        megapixels,
        aspectRatio: width && height ? parseFloat((width / height).toFixed(2)) : null
      },
      size: {
        bytes,
        formatted: sizeInfo.formatted,
        mb: sizeInfo.inMB,
        kb: sizeInfo.inKB,
        bytesPerPixel
      },
      optimization: {
        recommendation,
        estimatedOptimizedBytes,
        estimatedOptimizedFormatted: formatBytes(estimatedOptimizedBytes).formatted,
        potentialSavingsBytes,
        potentialSavingsFormatted: formatBytes(potentialSavingsBytes).formatted,
        potentialSavingsPercent: bytes > 0 ? parseFloat(((potentialSavingsBytes / bytes) * 100).toFixed(1)) : 0
      },
      createdAt: asset.created_at,
      secureUrl: asset.secure_url
    };
  }

  /**
   * Compute aggregated size analytics for a specific folder or prefix
   *
   * @param {string} folderPath - Folder name (e.g. 'marketing' or 'avatars')
   * @param {object} [options={}]
   * @param {number} [options.maxItems=500]
   * @returns {Promise<FolderSizeAnalytics>}
   */
  async getFolderSizeAnalytics(folderPath, options = {}) {
    const cleanFolder = folderPath ? folderPath.replace(/^\/|\/$/g, '') : '';
    const prefix = cleanFolder ? `${cleanFolder}/` : '';

    const listRes = await this.assetService.list({
      prefix,
      max_results: options.maxItems || 500,
      resource_type: options.resource_type || 'image'
    });

    const resources = listRes.resources || [];
    let totalBytes = 0;
    const formatBreakdown = {};
    const heavyAssets = [];

    for (const item of resources) {
      const b = item.bytes || 0;
      totalBytes += b;

      const fmt = (item.format || 'unknown').toLowerCase();
      if (!formatBreakdown[fmt]) {
        formatBreakdown[fmt] = { count: 0, bytes: 0 };
      }
      formatBreakdown[fmt].count++;
      formatBreakdown[fmt].bytes += b;

      heavyAssets.push({
        public_id: item.public_id,
        format: item.format,
        bytes: b,
        formatted: formatBytes(b).formatted,
        secure_url: item.secure_url
      });
    }

    // Sort heavy assets descending
    heavyAssets.sort((a, b) => b.bytes - a.bytes);

    const fileCount = resources.length;
    const averageBytes = fileCount > 0 ? Math.round(totalBytes / fileCount) : 0;
    const totalFormatted = formatBytes(totalBytes);

    // Format breakdown with percentages
    const formatStats = {};
    for (const [fmt, stat] of Object.entries(formatBreakdown)) {
      formatStats[fmt] = {
        count: stat.count,
        countPercent: fileCount > 0 ? parseFloat(((stat.count / fileCount) * 100).toFixed(1)) : 0,
        bytes: stat.bytes,
        formatted: formatBytes(stat.bytes).formatted,
        bytesPercent: totalBytes > 0 ? parseFloat(((stat.bytes / totalBytes) * 100).toFixed(1)) : 0
      };
    }

    return {
      folder: cleanFolder || 'root',
      fileCount,
      totalSize: {
        bytes: totalBytes,
        formatted: totalFormatted.formatted,
        mb: totalFormatted.inMB,
        gb: totalFormatted.inGB
      },
      averageSize: {
        bytes: averageBytes,
        formatted: formatBytes(averageBytes).formatted,
        mb: bytesToMB(averageBytes)
      },
      largestAsset: heavyAssets[0] || null,
      smallestAsset: heavyAssets[heavyAssets.length - 1] || null,
      formatDistribution: formatStats,
      topHeaviestAssets: heavyAssets.slice(0, 5)
    };
  }

  /**
   * Find top N largest assets eating up storage quota
   *
   * @param {object} [options={}]
   * @param {number} [options.limit=10]
   * @param {'image'|'video'|'raw'|'all'} [options.resource_type='image']
   * @param {string} [options.folder]
   * @returns {Promise<Array<{ rank: number, public_id: string, bytes: number, formatted: string, format: string, secure_url: string }>>}
   */
  async getHeavyAssets(options = {}) {
    const limit = options.limit || 10;
    const listRes = await this.assetService.list({
      prefix: options.folder ? `${options.folder.replace(/^\/|\/$/g, '')}/` : undefined,
      resource_type: options.resource_type || 'image',
      max_results: Math.max(limit * 2, 50)
    });

    const resources = listRes.resources || [];
    const sorted = [...resources].sort((a, b) => (b.bytes || 0) - (a.bytes || 0));

    return sorted.slice(0, limit).map((item, index) => ({
      rank: index + 1,
      public_id: item.public_id,
      bytes: item.bytes || 0,
      formatted: formatBytes(item.bytes || 0).formatted,
      format: item.format,
      width: item.width,
      height: item.height,
      secure_url: item.secure_url
    }));
  }

  /**
   * Calculate potential storage & bandwidth savings across all or folder assets
   *
   * @param {object} [options={}]
   * @param {string} [options.folder]
   * @returns {Promise<SavingsReport>}
   */
  async calculateOptimizationSavings(options = {}) {
    const listRes = await this.assetService.list({
      prefix: options.folder ? `${options.folder.replace(/^\/|\/$/g, '')}/` : undefined,
      max_results: 100
    });

    const resources = listRes.resources || [];
    let currentTotalBytes = 0;
    let potentialSavedBytes = 0;
    let unoptimizedFilesCount = 0;

    for (const item of resources) {
      const b = item.bytes || 0;
      currentTotalBytes += b;
      const fmt = (item.format || '').toLowerCase();

      // Estimate savings: PNG ~60%, Unoptimized JPG ~40%
      if (fmt === 'png' && b > 200000) {
        potentialSavedBytes += Math.round(b * 0.6);
        unoptimizedFilesCount++;
      } else if ((fmt === 'jpg' || fmt === 'jpeg') && b > 500000) {
        potentialSavedBytes += Math.round(b * 0.4);
        unoptimizedFilesCount++;
      }
    }

    const estimatedNewTotalBytes = currentTotalBytes - potentialSavedBytes;

    return {
      scannedFiles: resources.length,
      unoptimizedFilesCount,
      currentStorage: {
        bytes: currentTotalBytes,
        formatted: formatBytes(currentTotalBytes).formatted
      },
      projectedStorage: {
        bytes: estimatedNewTotalBytes,
        formatted: formatBytes(estimatedNewTotalBytes).formatted
      },
      potentialSavings: {
        bytes: potentialSavedBytes,
        formatted: formatBytes(potentialSavedBytes).formatted,
        percent: currentTotalBytes > 0 ? parseFloat(((potentialSavedBytes / currentTotalBytes) * 100).toFixed(1)) : 0
      },
      recommendedTransformations: [
        'f_auto (automatically serve modern formats like AVIF or WebP to supported browsers)',
        'q_auto (intelligent perceptual quality compression)'
      ]
    };
  }

  /**
   * Generate an executive printable report summarizing storage and analytics
   *
   * @returns {Promise<string>} Human-readable report string
   */
  async generateAnalyticsReport() {
    const usage = await this.getAccountUsage();
    const heavy = await this.getHeavyAssets({ limit: 5 });

    let report = `==========================================================\n`;
    report += `          CLOUDINARY STORAGE & SIZE ANALYTICS             \n`;
    report += `==========================================================\n`;
    report += `Plan:             ${usage.plan}\n`;
    report += `Storage Used:     ${usage.storage.usedFormatted} / ${usage.storage.limitFormatted} (${usage.storage.usedPercent}%)\n`;
    report += `Storage Free:     ${usage.storage.remainingFormatted}\n`;
    report += `Bandwidth Used:   ${usage.bandwidth.usedFormatted} / ${usage.bandwidth.limitFormatted} (${usage.bandwidth.usedPercent}%)\n`;
    report += `Transformations:  ${usage.transformations.usedCount} / ${usage.transformations.limitCount} (${usage.transformations.usedPercent}%)\n`;
    report += `Total Resources:  ${usage.resourceCounts.total} (Images: ${usage.resourceCounts.image}, Videos: ${usage.resourceCounts.video}, Raw: ${usage.resourceCounts.raw})\n`;
    report += `----------------------------------------------------------\n`;
    report += `TOP 5 HEAVIEST ASSETS:\n`;

    if (heavy.length === 0) {
      report += `  (No assets found)\n`;
    } else {
      heavy.forEach((h) => {
        report += `  ${h.rank}. [${h.formatted}] ${h.public_id} (${h.format})\n`;
      });
    }

    report += `==========================================================\n`;
    return report;
  }
}
