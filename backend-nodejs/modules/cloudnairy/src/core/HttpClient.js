import { API_BASE_URL } from '../utils/constants.js';
import {
  CloudinaryError,
  AuthenticationError,
  NotFoundError,
  RateLimitError,
  UploadError
} from './Errors.js';

/**
 * Robust HTTP Client for Cloudinary REST and Admin APIs
 */
export class HttpClient {
  /**
   * @param {import('./Config.js').Config} config
   * @param {import('../test-utils/MockCloudinaryProvider.js').MockCloudinaryProvider} [mockProvider]
   */
  constructor(config, mockProvider = null) {
    this.config = config;
    this.mockProvider = mockProvider;
  }

  /**
   * Make a JSON request to Cloudinary API
   *
   * @param {string} endpoint - Path like `/resources/image`
   * @param {object} [options]
   * @param {'GET'|'POST'|'PUT'|'DELETE'} [options.method='GET']
   * @param {Record<string, any>} [options.body]
   * @param {Record<string, any>} [options.query]
   * @param {Record<string, string>} [options.headers]
   * @param {number} [options.retries=2]
   * @returns {Promise<any>}
   */
  async request(endpoint, options = {}) {
    if (this.config.isTestMode && this.mockProvider) {
      return this._handleMockRequest(endpoint, options);
    }

    const method = options.method || 'GET';
    const retries = options.retries !== undefined ? options.retries : 2;
    let url = endpoint.startsWith('http')
      ? endpoint
      : `${API_BASE_URL}/${this.config.cloudName}${endpoint}`;

    if (options.query && Object.keys(options.query).length > 0) {
      const qs = new URLSearchParams();
      for (const [key, value] of Object.entries(options.query)) {
        if (value !== undefined && value !== null) {
          if (Array.isArray(value)) {
            value.forEach((v) => qs.append(key, String(v)));
          } else {
            qs.append(key, String(value));
          }
        }
      }
      url += (url.includes('?') ? '&' : '?') + qs.toString();
    }

    const headers = {
      Accept: 'application/json',
      ...options.headers
    };

    // Add Basic auth header if not present
    if (!headers.Authorization && this.config.apiKey && this.config.apiSecret) {
      headers.Authorization = this.config.getBasicAuthHeader();
    }

    let requestBody = null;
    if (options.body) {
      if (typeof FormData !== 'undefined' && options.body instanceof FormData) {
        requestBody = options.body;
      } else if (typeof options.body === 'object') {
        headers['Content-Type'] = 'application/json';
        requestBody = JSON.stringify(options.body);
      } else {
        requestBody = options.body;
      }
    }

    let attempt = 0;
    while (true) {
      attempt++;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

      try {
        const response = await fetch(url, {
          method,
          headers,
          body: requestBody,
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        const contentType = response.headers.get('content-type') || '';
        let data;
        if (contentType.includes('application/json')) {
          data = await response.json();
        } else {
          data = await response.text();
        }

        if (!response.ok) {
          const errorMessage =
            (data && data.error && data.error.message) ||
            (data && data.message) ||
            `HTTP ${response.status} ${response.statusText}`;

          if (response.status === 401 || response.status === 403) {
            throw new AuthenticationError(errorMessage, data);
          }
          if (response.status === 404) {
            throw new NotFoundError(errorMessage, data);
          }
          if (response.status === 429) {
            if (attempt <= retries) {
              const backoff = Math.pow(2, attempt) * 1000;
              await new Promise((resolve) => setTimeout(resolve, backoff));
              continue;
            }
            throw new RateLimitError(errorMessage, data);
          }
          throw new CloudinaryError(errorMessage, response.status, data);
        }

        return data;
      } catch (err) {
        clearTimeout(timeoutId);

        if (err.name === 'AbortError') {
          throw new CloudinaryError(`Request timed out after ${this.config.timeout}ms`, 408);
        }

        // Retry on network errors
        if (attempt <= retries && (err.name === 'FetchError' || err.code === 'ECONNRESET')) {
          const backoff = Math.pow(2, attempt) * 500;
          await new Promise((resolve) => setTimeout(resolve, backoff));
          continue;
        }

        throw err;
      }
    }
  }

  /**
   * Internal router for mock provider
   * @private
   */
  async _handleMockRequest(endpoint, options) {
    // Usage endpoint
    if (endpoint === '/usage' || endpoint.startsWith('/usage?')) {
      return this.mockProvider.getUsage();
    }

    // List resources
    if (endpoint.startsWith('/resources/') && options.method === 'GET' && !endpoint.includes('/upload/')) {
      const parts = endpoint.split('/');
      const resourceType = parts[2] || 'image';
      return this.mockProvider.list({
        resource_type: resourceType,
        ...options.query
      });
    }

    // Single resource details: /resources/:resource_type/upload/:public_id
    if (endpoint.includes('/resources/') && (options.method === 'GET' || !options.method)) {
      const parts = endpoint.split('/');
      // e.g. /resources/image/upload/sample
      const publicId = decodeURIComponent(parts.slice(4).join('/'));
      return this.mockProvider.get(publicId, options);
    }

    // Destroy asset endpoint: POST /:resource_type/destroy
    if (endpoint.endsWith('/destroy') && options.method === 'POST') {
      const publicId = options.body?.public_id || (typeof options.body === 'string' ? JSON.parse(options.body).public_id : null);
      return this.mockProvider.destroy(publicId, options.body);
    }

    // Delete folder: DELETE /folders/:folder
    if (endpoint.startsWith('/folders/') && options.method === 'DELETE') {
      const folderName = decodeURIComponent(endpoint.substring('/folders/'.length));
      return this.mockProvider.deleteFolder(folderName);
    }

    // Delete resources by tag: DELETE /resources/:resource_type/tags/:tag
    if (endpoint.includes('/resources/') && endpoint.includes('/tags/') && options.method === 'DELETE') {
      const parts = endpoint.split('/tags/');
      const tag = decodeURIComponent(parts[1]);
      return this.mockProvider.deleteByTag(tag, options.query);
    }

    // Delete resources by prefix: DELETE /resources/:resource_type/:type?prefix=...
    if (endpoint.includes('/resources/') && options.method === 'DELETE' && options.query?.prefix) {
      return this.mockProvider.deleteByPrefix(options.query.prefix, options.query);
    }

    // Delete resource by public_ids: DELETE /resources/:resource_type/:type?public_ids[]=...
    if (endpoint.includes('/resources/') && options.method === 'DELETE') {
      const publicIds = options.query?.public_ids || [];
      return this.mockProvider.delete(publicIds, options.query);
    }

    // Upload endpoint: /:resource_type/upload
    if (endpoint.endsWith('/upload') && options.method === 'POST') {
      return this.mockProvider.upload(options.body?.file || 'mock_file', options.body || {});
    }

    // Search endpoint: /resources/search
    if (endpoint === '/resources/search') {
      return this.mockProvider.list({
        max_results: options.body?.max_results || 50
      });
    }

    throw new CloudinaryError(`Mock route not implemented for ${endpoint}`, 501);
  }
}
