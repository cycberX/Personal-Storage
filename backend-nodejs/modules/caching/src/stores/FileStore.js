import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { BaseStore } from './BaseStore.js';
import { serialize, deserialize } from '../utils/serializer.js';

/**
 * File-system based cache store using local disk / `/tmp`.
 * Zero external tools or Redis required.
 * Fully compatible with Vercel Serverless (/tmp), AWS Lambda (/tmp), and Render.
 */
export class FileStore extends BaseStore {
  /**
   * @param {object} [options]
   * @param {string} [options.dir] Directory to store cache files (defaults to os.tmpdir()/omnicache)
   * @param {number} [options.defaultTtl=60] Default TTL in seconds
   * @param {number} [options.maxFiles=5000] Maximum number of cached files
   */
  constructor(options = {}) {
    super();
    this.dir = options.dir || path.join(os.tmpdir(), 'omnicache');
    this.defaultTtl = options.defaultTtl || 60;
    this.maxFiles = options.maxFiles || 5000;
    this._initialized = false;
  }

  async _ensureDir() {
    if (!this._initialized) {
      await fs.mkdir(this.dir, { recursive: true });
      this._initialized = true;
    }
  }

  _hashKey(key) {
    return crypto.createHash('sha256').update(key).digest('hex');
  }

  _getFilePath(key) {
    const hash = this._hashKey(key);
    return path.join(this.dir, `${hash}.json`);
  }

  async get(key) {
    await this._ensureDir();
    const filePath = this._getFilePath(key);

    try {
      const content = await fs.readFile(filePath, 'utf-8');
      const entry = deserialize(content);
      if (!entry) return null;

      if (entry.expiresAt && Date.now() > entry.expiresAt) {
        await this.delete(key);
        return null;
      }

      return entry.value;
    } catch (err) {
      // File not found or read error
      return null;
    }
  }

  async set(key, value, options = {}) {
    await this._ensureDir();
    const filePath = this._getFilePath(key);
    const tempPath = `${filePath}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;

    const ttl = options.ttl !== undefined ? options.ttl : this.defaultTtl;
    const expiresAt = ttl > 0 ? Date.now() + ttl * 1000 : null;
    const tags = Array.isArray(options.tags) ? options.tags : [];

    const entry = {
      key,
      value,
      expiresAt,
      tags,
      createdAt: Date.now()
    };

    const content = serialize(entry);

    try {
      // Atomic write: write to temp file then rename
      await fs.writeFile(tempPath, content, 'utf-8');
      await fs.rename(tempPath, filePath);
      return true;
    } catch (err) {
      try {
        await fs.unlink(tempPath);
      } catch {
        // Ignore unlink error
      }
      return false;
    }
  }

  async delete(key) {
    await this._ensureDir();
    const filePath = this._getFilePath(key);
    try {
      await fs.unlink(filePath);
      return true;
    } catch (err) {
      return false;
    }
  }

  async deleteByPattern(pattern) {
    await this._ensureDir();
    const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    const regex = new RegExp(`^${escaped}$`);

    let deletedCount = 0;
    try {
      const files = await fs.readdir(this.dir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const filePath = path.join(this.dir, file);
        try {
          const content = await fs.readFile(filePath, 'utf-8');
          const entry = deserialize(content);
          if (entry && entry.key && regex.test(entry.key)) {
            await fs.unlink(filePath);
            deletedCount++;
          }
        } catch {
          // File may have been removed concurrently
        }
      }
    } catch {
      // Ignore readdir error
    }

    return deletedCount;
  }

  async deleteByTags(tags) {
    await this._ensureDir();
    const tagList = new Set(Array.isArray(tags) ? tags : [tags]);
    let deletedCount = 0;

    try {
      const files = await fs.readdir(this.dir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const filePath = path.join(this.dir, file);
        try {
          const content = await fs.readFile(filePath, 'utf-8');
          const entry = deserialize(content);
          if (entry && Array.isArray(entry.tags)) {
            const hasTag = entry.tags.some((t) => tagList.has(t));
            if (hasTag) {
              await fs.unlink(filePath);
              deletedCount++;
            }
          }
        } catch {
          // Ignore
        }
      }
    } catch {
      // Ignore
    }

    return deletedCount;
  }

  async clear() {
    await this._ensureDir();
    try {
      const files = await fs.readdir(this.dir);
      for (const file of files) {
        try {
          await fs.unlink(path.join(this.dir, file));
        } catch {
          // Ignore
        }
      }
    } catch {
      // Ignore
    }
  }
}
