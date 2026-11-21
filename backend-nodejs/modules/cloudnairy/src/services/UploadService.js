import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Signature } from '../core/Signature.js';
import { UploadError } from '../core/Errors.js';
import { inferMediaType, pMap } from '../utils/helpers.js';
import { API_BASE_URL, DEFAULT_CHUNK_SIZE, MIN_CHUNK_SIZE } from '../utils/constants.js';

/**
 * Cloudinary Upload Service
 */
export class UploadService {
  /**
   * @param {import('../core/Config.js').Config} config
   * @param {import('../core/HttpClient.js').HttpClient} httpClient
   * @param {import('../test-utils/MockCloudinaryProvider.js').MockCloudinaryProvider} [mockProvider]
   */
  constructor(config, httpClient, mockProvider = null) {
    this.config = config;
    this.httpClient = httpClient;
    this.mockProvider = mockProvider;
  }

  /**
   * Upload an asset (file path, buffer, stream, base64 data URI, or remote URL)
   *
   * @param {string|Buffer|import('node:stream').Readable} file
   * @param {object} [options={}]
   * @param {string} [options.public_id]
   * @param {string} [options.folder]
   * @param {string[]} [options.tags]
   * @param {'image'|'video'|'raw'|'auto'} [options.resource_type='auto']
   * @param {string} [options.upload_preset]
   * @param {boolean} [options.overwrite=true]
   * @param {boolean} [options.use_filename]
   * @param {boolean} [options.unique_filename]
   * @param {string} [options.transformation]
   * @param {object} [options.context]
   * @param {string} [options.format]
   * @returns {Promise<any>} Cloudinary upload response object
   */
  async upload(file, options = {}) {
    if (!file) {
      throw new UploadError('No file provided for upload');
    }

    // In test/mock mode, fast-track through mock provider
    if (this.config.isTestMode && this.mockProvider) {
      return this.mockProvider.upload(file, options);
    }

    // Prepare upload payload
    const resourceType = options.resource_type || this._detectResourceType(file);
    const endpoint = `/${resourceType}/upload`;

    const formData = new FormData();
    const timestamp = Math.floor(Date.now() / 1000);
    const signParams = { timestamp };

    // Standard upload options
    const allowedParams = [
      'public_id',
      'folder',
      'tags',
      'overwrite',
      'use_filename',
      'unique_filename',
      'transformation',
      'format',
      'quality_analysis',
      'colors',
      'eager'
    ];

    for (const key of allowedParams) {
      if (options[key] !== undefined) {
        signParams[key] = options[key];
      }
    }

    // Determine signed vs unsigned
    const uploadPreset = options.upload_preset || this.config.uploadPreset;
    if (uploadPreset) {
      formData.append('upload_preset', uploadPreset);
      for (const [key, val] of Object.entries(signParams)) {
        if (key !== 'timestamp') {
          formData.append(key, Array.isArray(val) ? val.join(',') : String(val));
        }
      }
    } else {
      if (!this.config.apiKey || !this.config.apiSecret) {
        throw new UploadError(
          'API Key and Secret (or an upload_preset) are required for Cloudinary upload.'
        );
      }

      const signature = Signature.sign(signParams, this.config.apiSecret);

      formData.append('api_key', this.config.apiKey);
      formData.append('timestamp', String(timestamp));
      formData.append('signature', signature);

      for (const [key, val] of Object.entries(signParams)) {
        if (key !== 'timestamp') {
          formData.append(key, Array.isArray(val) ? val.join(',') : String(val));
        }
      }
    }

    // Attach file to FormData
    await this._appendFileToFormData(formData, file, options);

    return this.httpClient.request(endpoint, {
      method: 'POST',
      body: formData
    });
  }

  /**
   * Chunked upload for large files (> 20MB)
   *
   * @param {string|Buffer} file - Local file path or Buffer
   * @param {object} [options={}]
   * @param {number} [options.chunk_size=20971520] - Chunk size in bytes (min 5MB)
   * @param {(progress: { uploadedBytes: number, totalBytes: number, percent: number }) => void} [options.onProgress]
   * @returns {Promise<any>}
   */
  async uploadLarge(file, options = {}) {
    const chunkSize = Math.max(options.chunk_size || DEFAULT_CHUNK_SIZE, MIN_CHUNK_SIZE);

    let buffer;
    let totalBytes;

    if (Buffer.isBuffer(file)) {
      buffer = file;
      totalBytes = buffer.length;
    } else if (typeof file === 'string' && !file.startsWith('http') && !file.startsWith('data:')) {
      buffer = await fs.readFile(file);
      totalBytes = buffer.length;
    } else {
      // If remote or data URI, standard upload
      return this.upload(file, options);
    }

    // If file is smaller than chunk size, use standard upload
    if (totalBytes <= chunkSize) {
      return this.upload(buffer, options);
    }

    const uniqueUploadId = crypto.randomUUID();
    const resourceType = options.resource_type || 'auto';
    const totalChunks = Math.ceil(totalBytes / chunkSize);
    let lastResponse = null;

    for (let i = 0; i < totalChunks; i++) {
      const start = i * chunkSize;
      const end = Math.min(start + chunkSize, totalBytes);
      const chunk = buffer.subarray(start, end);
      const contentRange = `bytes ${start}-${end - 1}/${totalBytes}`;

      if (this.config.isTestMode && this.mockProvider) {
        lastResponse = await this.mockProvider.uploadChunk(
          chunk,
          [start, end - 1, totalBytes],
          uniqueUploadId,
          options
        );
      } else {
        const formData = new FormData();
        const timestamp = Math.floor(Date.now() / 1000);
        const signParams = { timestamp };

        if (options.public_id) signParams.public_id = options.public_id;
        if (options.folder) signParams.folder = options.folder;

        const signature = Signature.sign(signParams, this.config.apiSecret);
        formData.append('api_key', this.config.apiKey);
        formData.append('timestamp', String(timestamp));
        formData.append('signature', signature);
        if (options.public_id) formData.append('public_id', options.public_id);
        if (options.folder) formData.append('folder', options.folder);

        const blob = new Blob([chunk]);
        formData.append('file', blob, 'chunk.part');

        lastResponse = await this.httpClient.request(`/${resourceType}/upload`, {
          method: 'POST',
          body: formData,
          headers: {
            'X-Unique-Upload-Id': uniqueUploadId,
            'Content-Range': contentRange
          }
        });
      }

      if (options.onProgress) {
        options.onProgress({
          uploadedBytes: end,
          totalBytes,
          percent: parseFloat(((end / totalBytes) * 100).toFixed(2))
        });
      }
    }

    return lastResponse;
  }

  /**
   * Batch upload multiple files with concurrency control
   *
   * @param {Array<string|Buffer|object>} files - Array of files or objects { file, options }
   * @param {object} [commonOptions={}] - Options applied to all files
   * @param {number} [concurrency=3] - Maximum parallel uploads
   * @returns {Promise<Array<{ success: boolean, result?: any, error?: Error, file: any }>>}
   */
  async uploadBatch(files, commonOptions = {}, concurrency = 3) {
    if (!Array.isArray(files) || files.length === 0) {
      return [];
    }

    return pMap(
      files,
      async (item) => {
        let file = item;
        let itemOptions = { ...commonOptions };

        if (typeof item === 'object' && !Buffer.isBuffer(item) && item.file) {
          file = item.file;
          itemOptions = { ...commonOptions, ...item.options };
        }

        try {
          const result = await this.upload(file, itemOptions);
          return { success: true, result, file };
        } catch (error) {
          return { success: false, error, file };
        }
      },
      concurrency
    );
  }

  /**
   * Generate signed parameters for direct front-end (browser) uploads
   * Developers can send this payload to frontend forms/widgets without sharing API secrets
   *
   * @param {object} [params={}] - Parameters like folder, tags, public_id, timestamp
   * @returns {{ url: string, apiKey: string, timestamp: number, signature: string, params: Record<string, any> }}
   */
  createDirectUploadParams(params = {}) {
    const timestamp = params.timestamp || Math.floor(Date.now() / 1000);
    const signParams = { ...params, timestamp };

    const signature = Signature.sign(signParams, this.config.apiSecret);
    const resourceType = params.resource_type || 'image';

    return {
      url: `${API_BASE_URL}/${this.config.cloudName}/${resourceType}/upload`,
      apiKey: this.config.apiKey,
      timestamp,
      signature,
      params: signParams
    };
  }

  /**
   * Attach file payload (Buffer, Path, Stream, Base64, or URL) to FormData
   * @private
   */
  async _appendFileToFormData(formData, file, options) {
    if (Buffer.isBuffer(file)) {
      const mime = options.mimeType || 'application/octet-stream';
      const filename = options.filename || options.originalName || 'upload.png';
      const blob = new Blob([file], { type: mime });
      formData.append('file', blob, filename);
    } else if (typeof file === 'string') {
      if (file.startsWith('http://') || file.startsWith('https://') || file.startsWith('data:')) {
        // Cloudinary native support for remote URL or base64 data URI
        formData.append('file', file);
      } else {
        // Local file path
        try {
          const buffer = await fs.readFile(file);
          const basename = path.basename(file);
          const mime = inferMediaType(basename).mimeType;
          const blob = new Blob([buffer], { type: mime });
          formData.append('file', blob, basename);
        } catch (err) {
          throw new UploadError(`Failed to read local file "${file}": ${err.message}`, 400, err);
        }
      }
    } else if (file && typeof file.pipe === 'function') {
      // Readable stream: buffer the stream
      const chunks = [];
      for await (const chunk of file) {
        chunks.push(chunk);
      }
      const buffer = Buffer.concat(chunks);
      const blob = new Blob([buffer], { type: options.mimeType || 'application/octet-stream' });
      formData.append('file', blob, options.filename || 'stream_upload.bin');
    } else {
      throw new UploadError('Unsupported file type. Must be a Buffer, file path, URL, data URI, or Stream.');
    }
  }

  /**
   * Helper to detect resource type
   * @private
   */
  _detectResourceType(file) {
    if (typeof file === 'string') {
      return inferMediaType(file).resourceType;
    }
    return 'image';
  }
}
