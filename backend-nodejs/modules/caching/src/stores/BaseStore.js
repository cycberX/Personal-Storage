/**
 * Abstract Base Store for omnicache.
 */
export class BaseStore {
  /**
   * Retrieves an item from cache.
   * @param {string} key
   * @returns {Promise<object|null>}
   */
  async get(key) {
    throw new Error('Method "get" must be implemented');
  }

  /**
   * Stores an item in cache.
   * @param {string} key
   * @param {object} value
   * @param {object} [options]
   * @param {number} [options.ttl] TTL in seconds
   * @param {string[]} [options.tags] Cache tags
   * @returns {Promise<boolean>}
   */
  async set(key, value, options = {}) {
    throw new Error('Method "set" must be implemented');
  }

  /**
   * Deletes an item from cache.
   * @param {string} key
   * @returns {Promise<boolean>}
   */
  async delete(key) {
    throw new Error('Method "delete" must be implemented');
  }

  /**
   * Deletes all items matching a wildcard pattern (e.g. "omnicache:GET:/api/users*").
   * @param {string} pattern
   * @returns {Promise<number>}
   */
  async deleteByPattern(pattern) {
    throw new Error('Method "deleteByPattern" must be implemented');
  }

  /**
   * Deletes all items associated with one or more tags.
   * @param {string|string[]} tags
   * @returns {Promise<number>}
   */
  async deleteByTags(tags) {
    throw new Error('Method "deleteByTags" must be implemented');
  }

  /**
   * Clears the entire cache store.
   * @returns {Promise<void>}
   */
  async clear() {
    throw new Error('Method "clear" must be implemented');
  }

  /**
   * Checks if an item exists and is valid.
   * @param {string} key
   * @returns {Promise<boolean>}
   */
  async has(key) {
    const item = await this.get(key);
    return item !== null;
  }

  /**
   * Graceful cleanup.
   * @returns {Promise<void>}
   */
  async close() {
    // Default no-op
  }
}
