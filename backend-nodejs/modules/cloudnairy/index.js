import { CloudinaryClient } from './src/core/CloudinaryClient.js';
import { Config } from './src/core/Config.js';
import { Signature } from './src/core/Signature.js';
import { MultiAccountManager } from './src/core/MultiAccountManager.js';
import { UploadService } from './src/services/UploadService.js';
import { AssetService } from './src/services/AssetService.js';
import { SizeAnalyticsService } from './src/services/SizeAnalyticsService.js';
import { UrlService } from './src/services/UrlService.js';
import { MockCloudinaryProvider } from './src/test-utils/MockCloudinaryProvider.js';
import {
  CloudinaryError,
  AuthenticationError,
  UploadError,
  NotFoundError,
  RateLimitError,
  AnalyticsError
} from './src/core/Errors.js';
import {
  formatBytes,
  bytesToMB,
  bytesToGB,
  inferMediaType,
  pMap
} from './src/utils/helpers.js';
import {
  RESOURCE_TYPES,
  DELIVERY_TYPES,
  DEFAULT_CHUNK_SIZE
} from './src/utils/constants.js';

/**
 * Factory function to instantiate Cloudinary SDK
 * @param {string|object} [configOrToken]
 * @returns {CloudinaryClient}
 */
export function createClient(configOrToken) {
  return new CloudinaryClient(configOrToken);
}

/**
 * Factory function to instantiate MultiAccountManager
 * @param {Record<string, string|object>} [accounts]
 * @param {string} [defaultAccountName]
 * @returns {MultiAccountManager}
 */
export function createMultiAccountManager(accounts, defaultAccountName) {
  return new MultiAccountManager(accounts, defaultAccountName);
}

// Default export is CloudinaryClient
export default CloudinaryClient;

// Named exports
export {
  CloudinaryClient,
  CloudinaryClient as Cloudinary,
  MultiAccountManager,
  Config,
  Signature,
  UploadService,
  AssetService,
  SizeAnalyticsService,
  UrlService,
  MockCloudinaryProvider,
  CloudinaryError,
  AuthenticationError,
  UploadError,
  NotFoundError,
  RateLimitError,
  AnalyticsError,
  formatBytes,
  bytesToMB,
  bytesToGB,
  inferMediaType,
  pMap,
  RESOURCE_TYPES,
  DELIVERY_TYPES,
  DEFAULT_CHUNK_SIZE
};
