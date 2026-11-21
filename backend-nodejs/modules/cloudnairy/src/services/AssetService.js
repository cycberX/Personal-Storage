import { NotFoundError } from '../core/Errors.js';
import { UrlService } from './UrlService.js';
import { Signature } from '../core/Signature.js';

/**
 * Cloudinary Asset Retrieval and Management Service
 */
export class AssetService {
  /**
   * @param {import('../core/Config.js').Config} config
   * @param {import('../core/HttpClient.js').HttpClient} httpClient
   * @param {import('../test-utils/MockCloudinaryProvider.js').MockCloudinaryProvider} [mockProvider]
   */
  constructor(config, httpClient, mockProvider = null) {
    this.config = config;
    this.httpClient = httpClient;
    this.mockProvider = mockProvider;
    this.urlService = new UrlService(config);
  }

  /**
   * Get detailed metadata for a single asset
   *
   * @param {string} publicId - Cloudinary public ID
   * @param {object} [options={}]
   * @param {'image'|'video'|'raw'} [options.resource_type='image']
   * @param {'upload'|'private'|'authenticated'} [options.type='upload']
   * @param {boolean} [options.colors=false]
   * @param {boolean} [options.image_metadata=false]
   * @returns {Promise<any>} Detailed asset record
   */
  async get(publicId, options = {}) {
    if (!publicId) {
      throw new Error('publicId is required to get an asset');
    }

    if (this.config.isTestMode && this.mockProvider) {
      return this.mockProvider.get(publicId, options);
    }

    const resourceType = options.resource_type || 'image';
    const type = options.type || 'upload';
    const endpoint = `/resources/${resourceType}/${type}/${encodeURIComponent(publicId)}`;

    return this.httpClient.request(endpoint, {
      method: 'GET',
      query: {
        colors: options.colors,
        image_metadata: options.image_metadata
      }
    });
  }

  /**
   * Check if an asset exists on Cloudinary
   *
   * @param {string} publicId
   * @param {object} [options={}]
   * @returns {Promise<boolean>}
   */
  async exists(publicId, options = {}) {
    try {
      await this.get(publicId, options);
      return true;
    } catch (err) {
      if (err instanceof NotFoundError || err.statusCode === 404) {
        return false;
      }
      throw err;
    }
  }

  /**
   * List assets with pagination and filters
   *
   * @param {object} [options={}]
   * @param {'image'|'video'|'raw'} [options.resource_type='image']
   * @param {'upload'|'private'|'authenticated'} [options.type='upload']
   * @param {string} [options.prefix] - Filter by public_id prefix
   * @param {string} [options.next_cursor] - Cursor for pagination
   * @param {number} [options.max_results=10] - Number of items to return (max 500)
   * @param {boolean} [options.tags=true] - Include tags in response
   * @param {'asc'|'desc'} [options.direction]
   * @returns {Promise<{ resources: any[], next_cursor?: string, total_count?: number }>}
   */
  async list(options = {}) {
    if (this.config.isTestMode && this.mockProvider) {
      return this.mockProvider.list(options);
    }

    const resourceType = options.resource_type || 'image';
    const type = options.type || 'upload';
    const endpoint = `/resources/${resourceType}/${type}`;

    return this.httpClient.request(endpoint, {
      method: 'GET',
      query: {
        prefix: options.prefix,
        next_cursor: options.next_cursor,
        max_results: options.max_results || 10,
        tags: options.tags !== false,
        direction: options.direction
      }
    });
  }

  /**
   * List all assets under a specific folder
   *
   * @param {string} folder
   * @param {object} [options={}]
   * @returns {Promise<{ resources: any[], next_cursor?: string }>}
   */
  async listByFolder(folder, options = {}) {
    const cleanFolder = folder.replace(/^\/|\/$/g, '');
    return this.list({
      ...options,
      prefix: `${cleanFolder}/`
    });
  }

  /**
   * List assets by tag
   *
   * @param {string} tag
   * @param {object} [options={}]
   * @returns {Promise<{ resources: any[], next_cursor?: string }>}
   */
  async listByTag(tag, options = {}) {
    if (this.config.isTestMode && this.mockProvider) {
      return this.mockProvider.list({ ...options, tag });
    }

    const resourceType = options.resource_type || 'image';
    const endpoint = `/resources/${resourceType}/tags/${encodeURIComponent(tag)}`;

    return this.httpClient.request(endpoint, {
      method: 'GET',
      query: {
        max_results: options.max_results || 10,
        next_cursor: options.next_cursor
      }
    });
  }

  /**
   * Search Cloudinary assets using advanced search expressions
   *
   * @param {string|object} queryOrOptions
   * @returns {Promise<{ total_count: number, time: number, resources: any[], next_cursor?: string }>}
   */
  async search(queryOrOptions) {
    let body = {};
    if (typeof queryOrOptions === 'string') {
      body = { expression: queryOrOptions, max_results: 50 };
    } else {
      body = {
        expression: queryOrOptions.expression || '',
        max_results: queryOrOptions.max_results || 50,
        next_cursor: queryOrOptions.next_cursor,
        sort_by: queryOrOptions.sort_by,
        aggregate: queryOrOptions.aggregate
      };
    }

    if (this.config.isTestMode && this.mockProvider) {
      return this.mockProvider.list({ max_results: body.max_results });
    }

    return this.httpClient.request('/resources/search', {
      method: 'POST',
      body
    });
  }

  /**
   * Delete asset(s) by public_id
   *
   * @param {string|string[]} publicIds - Single public_id or array of public_ids
   * @param {object} [options={}]
   * @param {'image'|'video'|'raw'} [options.resource_type='image']
   * @param {'upload'|'private'|'authenticated'} [options.type='upload']
   * @param {boolean} [options.invalidate=true] - Invalidate CDN cache
   * @returns {Promise<any>}
   */
  async delete(publicIds, options = {}) {
    const ids = Array.isArray(publicIds) ? publicIds : [publicIds];

    if (this.config.isTestMode && this.mockProvider) {
      return this.mockProvider.delete(ids, options);
    }

    const resourceType = options.resource_type || 'image';
    const type = options.type || 'upload';
    const endpoint = `/resources/${resourceType}/${type}`;

    return this.httpClient.request(endpoint, {
      method: 'DELETE',
      query: {
        public_ids: ids,
        invalidate: options.invalidate !== false
      }
    });
  }

  /**
   * Batch delete multiple assets with automatic chunking for > 100 items
   *
   * @param {string[]} publicIds - Array of public IDs to delete
   * @param {object} [options={}]
   * @param {'image'|'video'|'raw'} [options.resource_type='image']
   * @param {boolean} [options.invalidate=true]
   * @returns {Promise<{ deleted: Record<string, string>, total_deleted: number }>}
   */
  async deleteMany(publicIds, options = {}) {
    if (!Array.isArray(publicIds) || publicIds.length === 0) {
      return { deleted: {}, total_deleted: 0 };
    }

    const chunkSize = 100; // Cloudinary max 100 public_ids per request
    const mergedDeleted = {};
    let totalDeleted = 0;

    for (let i = 0; i < publicIds.length; i += chunkSize) {
      const chunk = publicIds.slice(i, i + chunkSize);
      const res = await this.delete(chunk, options);
      if (res && res.deleted) {
        for (const [id, status] of Object.entries(res.deleted)) {
          mergedDeleted[id] = status;
          if (status === 'deleted') totalDeleted++;
        }
      }
    }

    return {
      deleted: mergedDeleted,
      total_deleted: totalDeleted
    };
  }

  /**
   * Delete all assets matching a public_id prefix
   *
   * @param {string} prefix - E.g. 'users/123/' or 'temp/'
   * @param {object} [options={}]
   * @param {'image'|'video'|'raw'|'all'} [options.resource_type='image']
   * @param {'upload'|'private'|'authenticated'} [options.type='upload']
   * @param {boolean} [options.invalidate=true]
   * @returns {Promise<any>}
   */
  async deleteByPrefix(prefix, options = {}) {
    if (!prefix) {
      throw new Error('Prefix is required for deleteByPrefix');
    }

    if (this.config.isTestMode && this.mockProvider) {
      return this.mockProvider.deleteByPrefix(prefix, options);
    }

    const resourceType = options.resource_type || 'image';
    const type = options.type || 'upload';
    const endpoint = `/resources/${resourceType}/${type}`;

    return this.httpClient.request(endpoint, {
      method: 'DELETE',
      query: {
        prefix,
        all: true,
        invalidate: options.invalidate !== false
      }
    });
  }

  /**
   * Delete all assets matching a tag
   *
   * @param {string} tag - Tag name
   * @param {object} [options={}]
   * @param {'image'|'video'|'raw'} [options.resource_type='image']
   * @param {boolean} [options.invalidate=true]
   * @returns {Promise<any>}
   */
  async deleteByTag(tag, options = {}) {
    if (!tag) {
      throw new Error('Tag is required for deleteByTag');
    }

    if (this.config.isTestMode && this.mockProvider) {
      return this.mockProvider.deleteByTag(tag, options);
    }

    const resourceType = options.resource_type || 'image';
    const endpoint = `/resources/${resourceType}/tags/${encodeURIComponent(tag)}`;

    return this.httpClient.request(endpoint, {
      method: 'DELETE',
      query: {
        invalidate: options.invalidate !== false
      }
    });
  }

  /**
   * Delete an entire folder and all its assets
   *
   * @param {string} folderPath - Folder path to delete (e.g. 'campaigns/spring')
   * @param {object} [options={}]
   * @param {boolean} [options.deleteAssetsFirst=true]
   * @returns {Promise<{ deleted_assets?: any, folder_result: any }>}
   */
  async deleteFolder(folderPath, options = {}) {
    if (!folderPath) {
      throw new Error('folderPath is required to delete folder');
    }

    const cleanFolder = folderPath.replace(/^\/|\/$/g, '');

    if (this.config.isTestMode && this.mockProvider) {
      const res = await this.mockProvider.deleteFolder(cleanFolder);
      return { folder_result: res };
    }

    let assetDeleteRes = null;
    if (options.deleteAssetsFirst !== false) {
      // 1. Delete all assets with prefix
      assetDeleteRes = await this.deleteByPrefix(`${cleanFolder}/`, options);
    }

    // 2. Delete the empty folder entry via Admin API
    const folderRes = await this.httpClient.request(`/folders/${encodeURIComponent(cleanFolder)}`, {
      method: 'DELETE'
    });

    return {
      deleted_assets: assetDeleteRes,
      folder_result: folderRes
    };
  }

  /**
   * Immediate asset destruction using Cloudinary Upload API (`POST /:resource_type/destroy`)
   *
   * @param {string} publicId
   * @param {object} [options={}]
   * @param {'image'|'video'|'raw'} [options.resource_type='image']
   * @param {boolean} [options.invalidate=true]
   * @param {'upload'|'private'|'authenticated'} [options.type]
   * @returns {Promise<{ result: 'ok'|'not found' }>}
   */
  async destroy(publicId, options = {}) {
    if (!publicId) {
      throw new Error('publicId is required for destroy');
    }

    if (this.config.isTestMode && this.mockProvider) {
      return this.mockProvider.destroy(publicId, options);
    }

    const resourceType = options.resource_type || 'image';
    const timestamp = Math.floor(Date.now() / 1000);
    const signParams = {
      public_id: publicId,
      timestamp
    };

    if (options.type) signParams.type = options.type;
    if (options.invalidate !== undefined) signParams.invalidate = options.invalidate;

    const signature = Signature.sign(signParams, this.config.apiSecret);

    const formData = new FormData();
    formData.append('api_key', this.config.apiKey);
    formData.append('timestamp', String(timestamp));
    formData.append('signature', signature);
    formData.append('public_id', publicId);
    if (options.type) formData.append('type', options.type);
    if (options.invalidate !== undefined) formData.append('invalidate', String(options.invalidate));

    return this.httpClient.request(`/${resourceType}/destroy`, {
      method: 'POST',
      body: formData
    });
  }

  /**
   * Delete derived transformed versions of an asset while keeping the original
   *
   * @param {string[]} derivedResourceIds
   * @returns {Promise<any>}
   */
  async deleteDerived(derivedResourceIds) {
    const ids = Array.isArray(derivedResourceIds) ? derivedResourceIds : [derivedResourceIds];
    return this.httpClient.request('/derived_resources', {
      method: 'DELETE',
      query: {
        derived_resource_ids: ids
      }
    });
  }

  /**
   * Download asset binary buffer
   *
   * @param {string} publicId
   * @param {object} [options={}]
   * @returns {Promise<Buffer>}
   */
  async download(publicId, options = {}) {
    const url = this.urlService.generateUrl(publicId, options);
    const response = await fetch(url);
    if (!response.ok) {
      throw new NotFoundError(`Failed to download asset from ${url}: HTTP ${response.status}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }
}
