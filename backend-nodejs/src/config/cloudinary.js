import { MultiAccountManager } from '../../modules/cloudnairy/index.js';
import env from './env.js';
import crypto from 'crypto';

// Initialize MultiAccountManager with primary Cloudinary account
export const accountManager = new MultiAccountManager(
  {
    primary: env.CLOUDINARY_ACCOUNT_PRIMARY || env.CLOUDINARY_URL
  },
  'primary'
);

console.log('[Cloudinary] MultiAccountManager initialized with accounts:', accountManager.listAccounts().map(a => `${a.name} (${a.cloudName})`));

/**
 * Upload a file with automatic failover between registered accounts.
 * Note: Folders are supported strictly in the database layer, NOT in Cloudinary.
 * Therefore, assets are stored flat in Cloudinary with unique IDs.
 *
 * @param {Buffer} buffer
 * @param {object} options
 * @param {string} [options.originalName]
 * @param {string} [options.resourceType]
 * @param {string} [preferredAccount]
 * @returns {Promise<{ result: any, accountUsed: string }>}
 */
export async function uploadToCloudinary(buffer, options = {}, preferredAccount = null) {
  const fileHash = crypto.randomBytes(8).toString('hex');
  const safeName = (options.originalName || 'file')
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_');

  // Flat public_id in Cloudinary (NO folders in Cloudinary as requested)
  const publicId = `file_${Date.now()}_${fileHash}_${safeName}`;

  const uploadOptions = {
    public_id: publicId,
    filename: options.filename || options.originalName || `${safeName}.png`,
    mimeType: options.mimeType,
    resource_type: options.resourceType || 'auto',
    tags: options.tags || ['drive-upload']
  };

  const preferredOrder = preferredAccount
    ? [preferredAccount, ...accountManager.listAccounts().map(a => a.name).filter(n => n !== preferredAccount)]
    : null;

  return await accountManager.uploadWithFailover(buffer, uploadOptions, preferredOrder);
}

/**
 * Delete a file asset from Cloudinary using the account that owns the asset.
 *
 * @param {string} publicId
 * @param {string} [accountName='primary']
 * @param {string} [resourceType='image']
 */
export async function deleteFromCloudinary(publicId, accountName = 'primary', resourceType = 'image') {
  try {
    const client = accountManager.get(accountName);
    return await client.delete(publicId, { resource_type: resourceType });
  } catch (error) {
    // If account not found or error, try default or fallback
    try {
      const defaultClient = accountManager.get();
      return await defaultClient.delete(publicId, { resource_type: resourceType });
    } catch (fallbackError) {
      console.warn(`[Cloudinary] Failed to delete ${publicId}:`, fallbackError.message);
      return { result: 'not_found_or_error', error: fallbackError.message };
    }
  }
}

/**
 * Batch delete multiple assets from Cloudinary
 *
 * @param {Array<{ publicId: string, accountName?: string, resourceType?: string }>} items
 */
export async function deleteManyFromCloudinary(items) {
  const results = [];
  for (const item of items) {
    const res = await deleteFromCloudinary(item.publicId, item.accountName, item.resourceType);
    results.push({ publicId: item.publicId, status: res });
  }
  return results;
}

/**
 * Generate a transformed delivery URL
 *
 * @param {string} publicId
 * @param {object} transformOptions
 * @param {string} [accountName='primary']
 * @returns {string}
 */
export function buildTransformedUrl(publicId, transformOptions = {}, accountName = 'primary') {
  try {
    const client = accountManager.get(accountName);
    return client.url(publicId, transformOptions);
  } catch {
    const defaultClient = accountManager.get();
    return defaultClient.url(publicId, transformOptions);
  }
}

/**
 * Get aggregate multi-account storage and usage analytics
 */
export async function getStorageAnalytics() {
  return await accountManager.getAggregateAnalytics();
}

/**
 * List all configured accounts
 */
export function listCloudinaryAccounts() {
  return accountManager.listAccounts();
}

/**
 * Register a new account / tenant dynamically
 */
export function registerCloudinaryAccount(name, configOrToken, options = {}) {
  return accountManager.register(name, configOrToken, options);
}
