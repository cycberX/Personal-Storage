import crypto from 'node:crypto';

/**
 * In-memory Mock Provider for Cloudinary SDK
 * Enables zero-setup, zero-cost developer testing with a single test token
 */
export class MockCloudinaryProvider {
  constructor(cloudName = 'test-developer-cloud') {
    this.cloudName = cloudName;
    /** @type {Map<string, any>} */
    this.assets = new Map();
    this.chunkedSessions = new Map();
    this.folders = new Set(['sample-images', 'marketing', 'documents']);
    this.bandwidthUsedBytes = 1500000;
    this.transformationsCount = 24;
    this._seedDefaultAssets();
  }

  _seedDefaultAssets() {
    const seed = [
      {
        public_id: 'sample-images/hero-banner',
        format: 'jpg',
        version: 1700000001,
        resource_type: 'image',
        type: 'upload',
        created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
        bytes: 1845200, // ~1.8 MB
        width: 1920,
        height: 1080,
        folder: 'sample-images',
        tags: ['hero', 'banner', 'website']
      },
      {
        public_id: 'sample-images/avatar-large',
        format: 'png',
        version: 1700000002,
        resource_type: 'image',
        type: 'upload',
        created_at: new Date(Date.now() - 86400000 * 4).toISOString(),
        bytes: 542000, // ~542 KB
        width: 800,
        height: 800,
        folder: 'sample-images',
        tags: ['avatar', 'profile']
      },
      {
        public_id: 'marketing/promo-video',
        format: 'mp4',
        version: 1700000003,
        resource_type: 'video',
        type: 'upload',
        created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
        bytes: 14500000, // ~14.5 MB
        width: 1280,
        height: 720,
        duration: 32.5,
        folder: 'marketing',
        tags: ['promo', 'video']
      },
      {
        public_id: 'documents/spec-sheet',
        format: 'pdf',
        version: 1700000004,
        resource_type: 'raw',
        type: 'upload',
        created_at: new Date(Date.now() - 86400000 * 1).toISOString(),
        bytes: 320000, // ~320 KB
        folder: 'documents',
        tags: ['docs', 'specs']
      }
    ];

    for (const item of seed) {
      item.url = `http://res.cloudinary.com/${this.cloudName}/${item.resource_type}/upload/v${item.version}/${item.public_id}.${item.format}`;
      item.secure_url = `https://res.cloudinary.com/${this.cloudName}/${item.resource_type}/upload/v${item.version}/${item.public_id}.${item.format}`;
      this.assets.set(item.public_id, item);
      if (item.folder) {
        this.folders.add(item.folder);
      }
    }
  }

  /**
   * Handle mock upload
   */
  async upload(file, options = {}) {
    const resourceType = options.resource_type || 'image';
    const folder = options.folder ? options.folder.replace(/^\/|\/$/g, '') : '';
    let publicId = options.public_id;

    if (!publicId) {
      const randomStr = crypto.randomBytes(8).toString('hex');
      publicId = folder ? `${folder}/${randomStr}` : randomStr;
    } else if (folder && !publicId.startsWith(folder)) {
      publicId = `${folder}/${publicId}`;
    }

    let bytes = 1024 * 128; // Default mock 128 KB
    let format = 'png';

    if (Buffer.isBuffer(file)) {
      bytes = file.length;
    } else if (typeof file === 'string') {
      if (file.startsWith('data:')) {
        const commaIdx = file.indexOf(',');
        if (commaIdx !== -1) {
          bytes = Math.floor((file.length - commaIdx) * 0.75);
          const mime = file.substring(5, commaIdx).split(';')[0];
          format = mime.split('/')[1] || 'png';
        }
      } else {
        const lastDot = file.lastIndexOf('.');
        if (lastDot !== -1) {
          format = file.substring(lastDot + 1).split('?')[0].toLowerCase();
        }
      }
    }

    if (options.format) {
      format = options.format;
    }

    const version = Math.floor(Date.now() / 1000);
    const asset = {
      asset_id: crypto.randomUUID(),
      public_id: publicId,
      version,
      version_id: crypto.randomBytes(16).toString('hex'),
      signature: crypto.randomBytes(20).toString('hex'),
      width: options.width || (resourceType === 'image' ? 1200 : undefined),
      height: options.height || (resourceType === 'image' ? 800 : undefined),
      format,
      resource_type: resourceType,
      created_at: new Date().toISOString(),
      tags: Array.isArray(options.tags) ? options.tags : options.tags ? [options.tags] : [],
      bytes,
      type: options.type || 'upload',
      etag: crypto.randomBytes(16).toString('hex'),
      placeholder: false,
      url: `http://res.cloudinary.com/${this.cloudName}/${resourceType}/upload/v${version}/${publicId}.${format}`,
      secure_url: `https://res.cloudinary.com/${this.cloudName}/${resourceType}/upload/v${version}/${publicId}.${format}`,
      folder: folder || (publicId.includes('/') ? publicId.substring(0, publicId.lastIndexOf('/')) : ''),
      original_filename: options.original_filename || 'mock_file'
    };

    this.assets.set(publicId, asset);
    if (asset.folder) {
      this.folders.add(asset.folder);
    }
    return asset;
  }

  /**
   * Handle mock chunked upload
   */
  async uploadChunk(chunkBuffer, range, uniqueId, options = {}) {
    const [start, end, total] = range;
    let session = this.chunkedSessions.get(uniqueId);
    if (!session) {
      session = {
        bytesReceived: 0,
        totalBytes: total,
        publicId: options.public_id || `chunked_${uniqueId}`
      };
      this.chunkedSessions.set(uniqueId, session);
    }

    session.bytesReceived += chunkBuffer.length;

    if (end + 1 >= total) {
      // Completed
      this.chunkedSessions.delete(uniqueId);
      return this.upload(chunkBuffer, {
        ...options,
        public_id: session.publicId,
        bytes: total
      });
    }

    return {
      status: 'partial',
      bytesReceived: session.bytesReceived,
      totalBytes: total,
      uniqueId
    };
  }

  /**
   * Get single asset by public_id
   */
  async get(publicId, options = {}) {
    const asset = this.assets.get(publicId);
    if (!asset) {
      const err = new Error(`Resource ${publicId} not found`);
      err.statusCode = 404;
      throw err;
    }
    return { ...asset };
  }

  /**
   * List assets with query / prefix / tags
   */
  async list(options = {}) {
    let items = Array.from(this.assets.values());

    if (options.resource_type && options.resource_type !== 'all') {
      items = items.filter((a) => a.resource_type === options.resource_type);
    }
    if (options.type) {
      items = items.filter((a) => a.type === options.type);
    }
    if (options.prefix) {
      items = items.filter((a) => a.public_id.startsWith(options.prefix));
    }
    if (options.tags && options.tag) {
      items = items.filter((a) => a.tags && a.tags.includes(options.tag));
    }

    const maxResults = options.max_results || 10;
    const paginated = items.slice(0, maxResults);

    return {
      resources: paginated,
      next_cursor: items.length > maxResults ? 'mock_next_cursor_token' : null,
      total_count: items.length
    };
  }

  /**
   * Delete single or multiple assets by public ID(s)
   * @param {string|string[]} publicIds
   * @param {object} [options]
   */
  async delete(publicIds, options = {}) {
    const ids = Array.isArray(publicIds) ? publicIds : [publicIds];
    const deletedMap = {};
    let deletedCount = 0;

    for (const id of ids) {
      if (this.assets.has(id)) {
        this.assets.delete(id);
        deletedMap[id] = 'deleted';
        deletedCount++;
      } else {
        deletedMap[id] = 'not_found';
      }
    }

    return {
      deleted: deletedMap,
      deleted_counts: {
        [options.resource_type || 'image']: { original: deletedCount, derived: 0 }
      },
      result: 'ok'
    };
  }

  /**
   * Destroy single asset via Upload API
   * @param {string} publicId
   * @param {object} [options]
   */
  async destroy(publicId, options = {}) {
    const existed = this.assets.delete(publicId);
    return {
      result: existed ? 'ok' : 'not found'
    };
  }

  /**
   * Delete assets by prefix
   * @param {string} prefix
   */
  async deleteByPrefix(prefix, options = {}) {
    const deletedMap = {};
    let count = 0;

    for (const [id, asset] of this.assets.entries()) {
      if (id.startsWith(prefix)) {
        if (!options.resource_type || options.resource_type === 'all' || asset.resource_type === options.resource_type) {
          this.assets.delete(id);
          deletedMap[id] = 'deleted';
          count++;
        }
      }
    }

    return {
      deleted: deletedMap,
      deleted_count: count,
      result: 'ok'
    };
  }

  /**
   * Delete assets by tag
   * @param {string} tag
   */
  async deleteByTag(tag, options = {}) {
    const deletedMap = {};
    let count = 0;

    for (const [id, asset] of this.assets.entries()) {
      if (asset.tags && asset.tags.includes(tag)) {
        if (!options.resource_type || options.resource_type === 'all' || asset.resource_type === options.resource_type) {
          this.assets.delete(id);
          deletedMap[id] = 'deleted';
          count++;
        }
      }
    }

    return {
      deleted: deletedMap,
      deleted_count: count,
      result: 'ok'
    };
  }

  /**
   * Delete folder and all its contents
   * @param {string} folderPath
   */
  async deleteFolder(folderPath) {
    const clean = folderPath.replace(/^\/|\/$/g, '');
    const prefix = `${clean}/`;
    await this.deleteByPrefix(prefix);
    const existed = this.folders.delete(clean);
    return {
      deleted: [clean],
      result: existed ? 'ok' : 'ok'
    };
  }

  /**
   * Return Cloudinary Admin Usage response
   */
  async getUsage(date = null) {
    let totalStorageBytes = 0;
    let imagesCount = 0;
    let videosCount = 0;
    let rawCount = 0;

    for (const asset of this.assets.values()) {
      totalStorageBytes += asset.bytes || 0;
      if (asset.resource_type === 'image') imagesCount++;
      else if (asset.resource_type === 'video') videosCount++;
      else rawCount++;
    }

    const storageLimitBytes = 25 * 1024 * 1024 * 1024; // 25 GB free plan
    const bandwidthLimitBytes = 25 * 1024 * 1024 * 1024; // 25 GB free plan

    return {
      plan: 'Free (Developer Test Mode)',
      last_updated: new Date().toISOString(),
      transformations: {
        usage: this.transformationsCount,
        credits_usage: 0.05,
        used_percent: (this.transformationsCount / 25000) * 100
      },
      objects: {
        usage: this.assets.size,
        used_percent: (this.assets.size / 25000) * 100
      },
      bandwidth: {
        usage: this.bandwidthUsedBytes,
        credits_usage: 0.1,
        used_percent: (this.bandwidthUsedBytes / bandwidthLimitBytes) * 100
      },
      storage: {
        usage: totalStorageBytes,
        credits_usage: (totalStorageBytes / (1024 * 1024 * 1024)),
        used_percent: (totalStorageBytes / storageLimitBytes) * 100
      },
      credits: {
        usage: 0.15,
        limit: 25,
        used_percent: (0.15 / 25) * 100
      },
      resources: {
        image: imagesCount,
        video: videosCount,
        raw: rawCount
      },
      media_limits: {
        image_max_size_bytes: 10485760, // 10 MB
        video_max_size_bytes: 104857600, // 100 MB
        raw_max_size_bytes: 10485760 // 10 MB
      }
    };
  }

  /**
   * Reset mock store
   */
  reset() {
    this.assets.clear();
    this.chunkedSessions.clear();
    this.folders.clear();
    this._seedDefaultAssets();
  }
}
