/**
 * Single-flight / Stampede Lock to prevent dogpiling / thundering herd.
 * If multiple requests for the same cache key arrive simultaneously,
 * only one executes the underlying handler, and all others await the same promise.
 */
export class StampedeLock {
  constructor(options = {}) {
    this.inFlight = new Map();
    this.timeoutMs = options.timeoutMs || 30000;
  }

  /**
   * Executes or joins an in-flight operation for the given key.
   * @param {string} key
   * @param {Function} fetcher Async function to execute if not already in-flight
   * @returns {Promise<any>}
   */
  async acquire(key, fetcher) {
    if (this.inFlight.has(key)) {
      return this.inFlight.get(key);
    }

    const promise = (async () => {
      let timer;
      try {
        const timeoutPromise = new Promise((_, reject) => {
          timer = setTimeout(() => {
            reject(new Error(`StampedeLock timeout after ${this.timeoutMs}ms for key: ${key}`));
          }, this.timeoutMs);
          if (timer.unref) timer.unref();
        });

        return await Promise.race([fetcher(), timeoutPromise]);
      } finally {
        if (timer) clearTimeout(timer);
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
    return promise;
  }

  isLocked(key) {
    return this.inFlight.has(key);
  }

  clear() {
    this.inFlight.clear();
  }
}
