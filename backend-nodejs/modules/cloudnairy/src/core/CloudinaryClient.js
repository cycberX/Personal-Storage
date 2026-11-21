import { Config } from './Config.js';
import { HttpClient } from './HttpClient.js';
import { MockCloudinaryProvider } from '../test-utils/MockCloudinaryProvider.js';
import { UploadService } from '../services/UploadService.js';
import { AssetService } from '../services/AssetService.js';
import { UrlService } from '../services/UrlService.js';
import { SizeAnalyticsService } from '../services/SizeAnalyticsService.js';
import { MultiAccountManager } from './MultiAccountManager.js';

/**
 * Unified Cloudinary SDK Client
 */
export class CloudinaryClient {
  /**
   * Instantiate Cloudinary SDK
   *
   * Can be instantiated with:
   * 1. Single connection string: `new CloudinaryClient("cloudinary://api_key:api_secret@cloud_name")`
   * 2. Developer test token: `new CloudinaryClient("test_token")`
   * 3. Config object: `new CloudinaryClient({ cloudName: "...", apiKey: "...", apiSecret: "..." })`
   * 4. Multi-accounts object:
   *    `new CloudinaryClient({ accounts: { prod: '...', dev: '...' }, defaultAccount: 'prod' })`
   * 5. Environment variables (CLOUDINARY_URL or CLOUDINARY_*)
   *
   * @param {string|object} [configOrToken]
   */
  constructor(configOrToken) {
    let resolvedConfig = configOrToken;
    this.accountManager = null;

    // Handle multi-account configuration object
    if (configOrToken && typeof configOrToken === 'object' && configOrToken.accounts) {
      const defaultName = configOrToken.defaultAccount || Object.keys(configOrToken.accounts)[0];
      resolvedConfig = configOrToken.accounts[defaultName];
      this.accountManager = new MultiAccountManager(configOrToken.accounts, defaultName);
    }

    this.config = new Config(resolvedConfig);

    // Initialize mock provider if in test mode
    this.mockProvider = this.config.isTestMode
      ? new MockCloudinaryProvider(this.config.cloudName)
      : null;

    this.httpClient = new HttpClient(this.config, this.mockProvider);

    // Services
    this.uploader = new UploadService(this.config, this.httpClient, this.mockProvider);
    this.assets = new AssetService(this.config, this.httpClient, this.mockProvider);
    this.urls = new UrlService(this.config);
    this.analytics = new SizeAnalyticsService(
      this.config,
      this.httpClient,
      this.assets,
      this.mockProvider
    );
  }

  // --- Multi-Account Management Shortcuts ---

  /**
   * Get client instance for another registered account
   * @param {string} [name]
   * @returns {CloudinaryClient}
   */
  account(name) {
    if (!this.accountManager) {
      this.accountManager = new MultiAccountManager();
      this.accountManager.register('default', this, { isDefault: true });
    }
    return this.accountManager.get(name);
  }

  /**
   * Register an additional account dynamically
   * @param {string} name
   * @param {string|object|CloudinaryClient} configOrToken
   * @param {object} [options]
   * @returns {CloudinaryClient}
   */
  registerAccount(name, configOrToken, options) {
    if (!this.accountManager) {
      this.accountManager = new MultiAccountManager();
      this.accountManager.register('default', this, { isDefault: true });
    }
    return this.accountManager.register(name, configOrToken, options);
  }

  /**
   * List all configured accounts
   */
  listAccounts() {
    if (!this.accountManager) {
      return [
        {
          name: 'default',
          cloudName: this.config.cloudName,
          isDefault: true,
          isTestMode: this.config.isTestMode
        }
      ];
    }
    return this.accountManager.listAccounts();
  }

  /**
   * Get cross-account aggregate analytics
   */
  async getAggregateAnalytics() {
    if (!this.accountManager) {
      const single = await this.getUsage();
      return {
        totalAccounts: 1,
        combined: {
          storage: single.storage,
          bandwidth: single.bandwidth,
          transformations: single.transformations,
          totalResources: single.resourceCounts.total
        },
        accounts: [
          {
            name: 'default',
            cloudName: this.config.cloudName,
            isDefault: true,
            storage: single.storage,
            bandwidth: single.bandwidth
          }
        ],
        quotaAlerts: []
      };
    }
    return this.accountManager.getAggregateAnalytics();
  }

  // --- Core Shortcuts ---

  /**
   * Upload an asset
   * @param {string|Buffer|import('node:stream').Readable} file
   * @param {object} [options]
   */
  async upload(file, options) {
    return this.uploader.upload(file, options);
  }

  /**
   * Chunked upload for large files
   * @param {string|Buffer} file
   * @param {object} [options]
   */
  async uploadLarge(file, options) {
    return this.uploader.uploadLarge(file, options);
  }

  /**
   * Get single asset metadata
   * @param {string} publicId
   * @param {object} [options]
   */
  async get(publicId, options) {
    return this.assets.get(publicId, options);
  }

  /**
   * Check if asset exists
   * @param {string} publicId
   * @param {object} [options]
   */
  async exists(publicId, options) {
    return this.assets.exists(publicId, options);
  }

  /**
   * List assets
   * @param {object} [options]
   */
  async list(options) {
    return this.assets.list(options);
  }

  /**
   * Delete asset(s) by public ID(s)
   * @param {string|string[]} publicIds
   * @param {object} [options]
   */
  async delete(publicIds, options) {
    return this.assets.delete(publicIds, options);
  }

  /**
   * Batch delete multiple assets
   * @param {string[]} publicIds
   * @param {object} [options]
   */
  async deleteMany(publicIds, options) {
    return this.assets.deleteMany(publicIds, options);
  }

  /**
   * Delete assets matching a prefix
   * @param {string} prefix
   * @param {object} [options]
   */
  async deleteByPrefix(prefix, options) {
    return this.assets.deleteByPrefix(prefix, options);
  }

  /**
   * Delete assets matching a tag
   * @param {string} tag
   * @param {object} [options]
   */
  async deleteByTag(tag, options) {
    return this.assets.deleteByTag(tag, options);
  }

  /**
   * Delete entire folder and all assets within it
   * @param {string} folderPath
   * @param {object} [options]
   */
  async deleteFolder(folderPath, options) {
    return this.assets.deleteFolder(folderPath, options);
  }

  /**
   * Immediate asset destruction via Upload API
   * @param {string} publicId
   * @param {object} [options]
   */
  async destroy(publicId, options) {
    return this.assets.destroy(publicId, options);
  }

  /**
   * Generate transformed delivery URL
   * @param {string} publicId
   * @param {object} [options]
   */
  url(publicId, options) {
    return this.urls.generateUrl(publicId, options);
  }

  /**
   * Get Account Storage, Bandwidth, and Size Usage
   * @param {string} [date]
   */
  async getUsage(date) {
    return this.analytics.getAccountUsage(date);
  }

  /**
   * Analyze storage size for a specific folder
   * @param {string} folder
   * @param {object} [options]
   */
  async getFolderAnalytics(folder, options) {
    return this.analytics.getFolderSizeAnalytics(folder, options);
  }

  /**
   * Get heaviest assets taking up storage
   * @param {object} [options]
   */
  async getHeavyAssets(options) {
    return this.analytics.getHeavyAssets(options);
  }

  /**
   * Verify token and connection to Cloudinary
   * @returns {Promise<{ ok: boolean, cloudName: string, isTestMode: boolean, plan?: string }>}
   */
  async ping() {
    try {
      const usage = await this.getUsage();
      return {
        ok: true,
        cloudName: this.config.cloudName,
        isTestMode: this.config.isTestMode,
        plan: usage.plan
      };
    } catch (err) {
      return {
        ok: false,
        cloudName: this.config.cloudName,
        isTestMode: this.config.isTestMode,
        error: err.message
      };
    }
  }
}
