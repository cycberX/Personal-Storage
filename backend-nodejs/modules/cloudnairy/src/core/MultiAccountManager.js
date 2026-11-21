import { CloudinaryClient } from './CloudinaryClient.js';
import { formatBytes } from '../utils/helpers.js';
import { CloudinaryError } from './Errors.js';

/**
 * Multi-Account Manager for Cloudinary
 * Handles multiple Cloudinary accounts, tenant routing, failover, and aggregate analytics
 */
export class MultiAccountManager {
  /**
   * @param {Record<string, string|object>} [initialAccounts={}]
   * @param {string} [defaultAccountName]
   */
  constructor(initialAccounts = {}, defaultAccountName = null) {
    /** @type {Map<string, { client: CloudinaryClient, options: AccountOptions }>} */
    this._accounts = new Map();
    this._defaultAccountName = defaultAccountName;
    this._roundRobinIndex = 0;

    if (initialAccounts && typeof initialAccounts === 'object') {
      for (const [name, config] of Object.entries(initialAccounts)) {
        this.register(name, config, {
          isDefault: defaultAccountName ? name === defaultAccountName : this._accounts.size === 0
        });
      }
    }
  }

  /**
   * Number of registered accounts
   * @returns {number}
   */
  get size() {
    return this._accounts.size;
  }

  /**
   * Register a new Cloudinary account
   *
   * @param {string} name - Unique identifier or tenant key (e.g. 'marketing', 'tenant_42', 'us_east')
   * @param {string|object|CloudinaryClient} configOrToken - Token string, credentials object, or existing client
   * @param {AccountOptions} [options={}]
   * @returns {CloudinaryClient} The registered client
   */
  register(name, configOrToken, options = {}) {
    if (!name || typeof name !== 'string') {
      throw new Error('Account name must be a non-empty string');
    }

    let client;
    if (configOrToken instanceof CloudinaryClient) {
      client = configOrToken;
    } else {
      client = new CloudinaryClient(configOrToken);
    }

    const accountOpts = {
      isDefault: options.isDefault || this._accounts.size === 0,
      tags: options.tags || [],
      quotaThresholdPercent: options.quotaThresholdPercent || 85,
      weight: options.weight || 1
    };

    this._accounts.set(name, { client, options: accountOpts });

    if (accountOpts.isDefault || !this._defaultAccountName) {
      this._defaultAccountName = name;
    }

    return client;
  }

  /**
   * Unregister an account
   * @param {string} name
   * @returns {boolean}
   */
  unregister(name) {
    const existed = this._accounts.delete(name);
    if (this._defaultAccountName === name) {
      const firstKey = this._accounts.keys().next().value;
      this._defaultAccountName = firstKey || null;
    }
    return existed;
  }

  /**
   * Check if account is registered
   * @param {string} name
   * @returns {boolean}
   */
  has(name) {
    return this._accounts.has(name);
  }

  /**
   * Get client for specific account
   * @param {string} [name] - If omitted, returns default account
   * @returns {CloudinaryClient}
   */
  get(name) {
    const targetName = name || this._defaultAccountName;
    if (!targetName) {
      throw new CloudinaryError('No accounts registered in MultiAccountManager');
    }

    const entry = this._accounts.get(targetName);
    if (!entry) {
      throw new CloudinaryError(`Account "${targetName}" is not registered in MultiAccountManager. Available: ${Array.from(this._accounts.keys()).join(', ')}`);
    }

    return entry.client;
  }

  /**
   * Fluent alias for `get(name)`
   * Usage: `manager.use('marketing').upload(...)`
   * @param {string} name
   * @returns {CloudinaryClient}
   */
  use(name) {
    return this.get(name);
  }

  /**
   * Set default account name
   * @param {string} name
   */
  setDefault(name) {
    if (!this._accounts.has(name)) {
      throw new CloudinaryError(`Cannot set default: account "${name}" is not registered`);
    }
    this._defaultAccountName = name;
    for (const [accName, entry] of this._accounts.entries()) {
      entry.options.isDefault = accName === name;
    }
  }

  /**
   * Get default account name
   * @returns {string|null}
   */
  getDefaultName() {
    return this._defaultAccountName;
  }

  /**
   * List all registered accounts with safe metadata
   * @returns {Array<AccountMetadata>}
   */
  listAccounts() {
    const list = [];
    for (const [name, entry] of this._accounts.entries()) {
      list.push({
        name,
        cloudName: entry.client.config.cloudName,
        isDefault: name === this._defaultAccountName,
        isTestMode: entry.client.config.isTestMode,
        tags: entry.options.tags,
        quotaThresholdPercent: entry.options.quotaThresholdPercent
      });
    }
    return list;
  }

  /**
   * Select an account using round-robin routing
   * @returns {{ name: string, client: CloudinaryClient }}
   */
  routeRoundRobin() {
    if (this._accounts.size === 0) {
      throw new CloudinaryError('No accounts registered for round-robin routing');
    }

    const names = Array.from(this._accounts.keys());
    const selectedName = names[this._roundRobinIndex % names.length];
    this._roundRobinIndex++;

    return {
      name: selectedName,
      client: this._accounts.get(selectedName).client
    };
  }

  /**
   * Select account with lowest storage usage percent
   * @returns {Promise<{ name: string, client: CloudinaryClient, usedPercent: number }>}
   */
  async routeLowestUsage() {
    if (this._accounts.size === 0) {
      throw new CloudinaryError('No accounts registered to evaluate usage');
    }

    let lowestAccount = null;
    let lowestPercent = Infinity;

    for (const [name, entry] of this._accounts.entries()) {
      try {
        const usage = await entry.client.getUsage();
        const percent = usage.storage.usedPercent;
        if (percent < lowestPercent) {
          lowestPercent = percent;
          lowestAccount = { name, client: entry.client, usedPercent: percent };
        }
      } catch {
        // In case of error querying usage, fallback to first available
        if (!lowestAccount) {
          lowestAccount = { name, client: entry.client, usedPercent: 0 };
        }
      }
    }

    return lowestAccount;
  }

  /**
   * Upload file with automatic failover between accounts
   * If primary account fails (e.g. rate limit 429 or network issue), tries fallback accounts in order
   *
   * @param {string|Buffer} file
   * @param {object} [uploadOptions={}]
   * @param {string[]} [preferredOrder] - Array of account names to try
   * @returns {Promise<{ result: any, accountUsed: string, failedAttempts: Array<{ name: string, error: string }> }>}
   */
  async uploadWithFailover(file, uploadOptions = {}, preferredOrder = null) {
    const accountNames = preferredOrder && preferredOrder.length > 0
      ? preferredOrder
      : [this._defaultAccountName, ...Array.from(this._accounts.keys()).filter((n) => n !== this._defaultAccountName)];

    const failedAttempts = [];

    for (const name of accountNames) {
      if (!this._accounts.has(name)) continue;

      const client = this._accounts.get(name).client;
      try {
        const result = await client.upload(file, uploadOptions);
        return {
          result,
          accountUsed: name,
          failedAttempts
        };
      } catch (err) {
        failedAttempts.push({
          name,
          error: err.message
        });
      }
    }

    throw new CloudinaryError(
      `Failover upload failed across all accounts (${accountNames.join(', ')}). Errors: ${JSON.stringify(failedAttempts)}`,
      500,
      failedAttempts
    );
  }

  /**
   * Fetch aggregate storage, bandwidth, and transformation analytics across all registered accounts
   *
   * @returns {Promise<AggregateUsageAnalytics>}
   */
  async getAggregateAnalytics() {
    if (this._accounts.size === 0) {
      throw new CloudinaryError('No accounts registered for aggregate analytics');
    }

    const accountBreakdowns = [];
    let totalStorageUsedBytes = 0;
    let totalStorageLimitBytes = 0;
    let totalBandwidthUsedBytes = 0;
    let totalBandwidthLimitBytes = 0;
    let totalTransformationsUsed = 0;
    let totalTransformationsLimit = 0;
    let totalResourcesCount = 0;
    const quotaAlerts = [];

    for (const [name, entry] of this._accounts.entries()) {
      try {
        const usage = await entry.client.getUsage();

        totalStorageUsedBytes += usage.storage.usedBytes;
        totalStorageLimitBytes += usage.storage.limitBytes;
        totalBandwidthUsedBytes += usage.bandwidth.usedBytes;
        totalBandwidthLimitBytes += usage.bandwidth.limitBytes;
        totalTransformationsUsed += usage.transformations.usedCount;
        totalTransformationsLimit += usage.transformations.limitCount;
        totalResourcesCount += usage.resourceCounts.total;

        // Check quota alert
        const threshold = entry.options.quotaThresholdPercent || 85;
        if (usage.storage.usedPercent >= threshold) {
          quotaAlerts.push({
            account: name,
            type: 'storage',
            currentPercent: usage.storage.usedPercent,
            threshold
          });
        }
        if (usage.bandwidth.usedPercent >= threshold) {
          quotaAlerts.push({
            account: name,
            type: 'bandwidth',
            currentPercent: usage.bandwidth.usedPercent,
            threshold
          });
        }

        accountBreakdowns.push({
          name,
          cloudName: entry.client.config.cloudName,
          isDefault: name === this._defaultAccountName,
          isTestMode: entry.client.config.isTestMode,
          plan: usage.plan,
          storage: {
            usedBytes: usage.storage.usedBytes,
            usedFormatted: usage.storage.usedFormatted,
            limitFormatted: usage.storage.limitFormatted,
            usedPercent: usage.storage.usedPercent
          },
          bandwidth: {
            usedBytes: usage.bandwidth.usedBytes,
            usedFormatted: usage.bandwidth.usedFormatted,
            limitFormatted: usage.bandwidth.limitFormatted,
            usedPercent: usage.bandwidth.usedPercent
          },
          transformations: {
            usedCount: usage.transformations.usedCount,
            limitCount: usage.transformations.limitCount
          },
          resourcesTotal: usage.resourceCounts.total
        });
      } catch (err) {
        accountBreakdowns.push({
          name,
          cloudName: entry.client.config.cloudName,
          error: err.message
        });
      }
    }

    const storageUsedFormatted = formatBytes(totalStorageUsedBytes);
    const storageLimitFormatted = formatBytes(totalStorageLimitBytes);
    const bandwidthUsedFormatted = formatBytes(totalBandwidthUsedBytes);
    const bandwidthLimitFormatted = formatBytes(totalBandwidthLimitBytes);

    const overallStoragePercent = totalStorageLimitBytes > 0
      ? parseFloat(((totalStorageUsedBytes / totalStorageLimitBytes) * 100).toFixed(2))
      : 0;

    const overallBandwidthPercent = totalBandwidthLimitBytes > 0
      ? parseFloat(((totalBandwidthUsedBytes / totalBandwidthLimitBytes) * 100).toFixed(2))
      : 0;

    // Calculate contribution percentage for each account
    for (const b of accountBreakdowns) {
      if (b.storage && totalStorageUsedBytes > 0) {
        b.storage.contributionPercent = parseFloat(((b.storage.usedBytes / totalStorageUsedBytes) * 100).toFixed(1));
      }
    }

    return {
      totalAccounts: this._accounts.size,
      combined: {
        storage: {
          usedBytes: totalStorageUsedBytes,
          usedFormatted: storageUsedFormatted.formatted,
          usedMB: storageUsedFormatted.inMB,
          usedGB: storageUsedFormatted.inGB,
          limitBytes: totalStorageLimitBytes,
          limitFormatted: storageLimitFormatted.formatted,
          usedPercent: overallStoragePercent
        },
        bandwidth: {
          usedBytes: totalBandwidthUsedBytes,
          usedFormatted: bandwidthUsedFormatted.formatted,
          limitBytes: totalBandwidthLimitBytes,
          limitFormatted: bandwidthLimitFormatted.formatted,
          usedPercent: overallBandwidthPercent
        },
        transformations: {
          usedCount: totalTransformationsUsed,
          limitCount: totalTransformationsLimit
        },
        totalResources: totalResourcesCount
      },
      accounts: accountBreakdowns,
      quotaAlerts
    };
  }

  /**
   * Delete asset(s) from a specific account
   * @param {string} accountName
   * @param {string|string[]} publicIds
   * @param {object} [options]
   */
  async deleteFrom(accountName, publicIds, options) {
    const client = this.get(accountName);
    return client.delete(publicIds, options);
  }

  /**
   * Destroy an asset from a specific account via Upload API
   * @param {string} accountName
   * @param {string} publicId
   * @param {object} [options]
   */
  async destroyFrom(accountName, publicId, options) {
    const client = this.get(accountName);
    return client.destroy(publicId, options);
  }

  /**
   * Attempt deletion of asset(s) across all registered accounts
   * Useful when an asset ID could exist in one of multiple tenants/accounts
   *
   * @param {string|string[]} publicIds
   * @param {object} [options]
   * @returns {Promise<Record<string, any>>} Map of accountName -> deletion result
   */
  async deleteAcrossAllAccounts(publicIds, options = {}) {
    const results = {};
    for (const [name, entry] of this._accounts.entries()) {
      try {
        results[name] = await entry.client.delete(publicIds, options);
      } catch (err) {
        results[name] = { error: err.message };
      }
    }
    return results;
  }

  /**
   * Generate human-readable cross-account printable summary report
   * @returns {Promise<string>}
   */
  async generateCrossAccountReport() {
    const agg = await this.getAggregateAnalytics();

    let out = `==========================================================\n`;
    out += `        MULTI-ACCOUNT CLOUDINARY AGGREGATE REPORT         \n`;
    out += `==========================================================\n`;
    out += `Total Accounts:        ${agg.totalAccounts}\n`;
    out += `Total Combined Storage: ${agg.combined.storage.usedFormatted} / ${agg.combined.storage.limitFormatted} (${agg.combined.storage.usedPercent}%)\n`;
    out += `Total Bandwidth:       ${agg.combined.bandwidth.usedFormatted} / ${agg.combined.bandwidth.limitFormatted} (${agg.combined.bandwidth.usedPercent}%)\n`;
    out += `Total Media Assets:    ${agg.combined.totalResources} assets\n`;
    out += `----------------------------------------------------------\n`;
    out += `PER-ACCOUNT BREAKDOWN:\n`;

    for (const acc of agg.accounts) {
      if (acc.error) {
        out += `  * [${acc.name}] Error: ${acc.error}\n`;
      } else {
        const defMarker = acc.isDefault ? ' (DEFAULT)' : '';
        const contrib = acc.storage.contributionPercent !== undefined ? ` [${acc.storage.contributionPercent}% of total]` : '';
        out += `  * [${acc.name}] ${acc.cloudName}${defMarker}:\n`;
        out += `      Storage:  ${acc.storage.usedFormatted} / ${acc.storage.limitFormatted} (${acc.storage.usedPercent}%)${contrib}\n`;
        out += `      Assets:   ${acc.resourcesTotal} resources\n`;
      }
    }

    if (agg.quotaAlerts.length > 0) {
      out += `----------------------------------------------------------\n`;
      out += `QUOTA ALERTS (${agg.quotaAlerts.length}):\n`;
      for (const alert of agg.quotaAlerts) {
        out += `  ! WARNING: Account "${alert.account}" ${alert.type} usage at ${alert.currentPercent}% (threshold: ${alert.threshold}%)\n`;
      }
    }

    out += `==========================================================\n`;
    return out;
  }
}

/**
 * @typedef {object} AccountOptions
 * @property {boolean} [isDefault=false]
 * @property {string[]} [tags=[]]
 * @property {number} [quotaThresholdPercent=85]
 * @property {number} [weight=1]
 */

/**
 * @typedef {object} AccountMetadata
 * @property {string} name
 * @property {string} cloudName
 * @property {boolean} isDefault
 * @property {boolean} isTestMode
 * @property {string[]} tags
 * @property {number} quotaThresholdPercent
 */

/**
 * @typedef {object} AggregateUsageAnalytics
 * @property {number} totalAccounts
 * @property {object} combined
 * @property {Array<any>} accounts
 * @property {Array<any>} quotaAlerts
 */
