import { CacheEngine } from './core/CacheEngine.js';
import { BaseStore } from './stores/BaseStore.js';
import { MemoryStore } from './stores/MemoryStore.js';
import { FileStore } from './stores/FileStore.js';
import { TieredStore } from './stores/TieredStore.js';
import { cacheMiddleware } from './middleware/express.js';
import { withCache } from './middleware/serverless.js';
import { withEdgeCache } from './middleware/webFetch.js';
import { detectEnvironment } from './utils/env.js';

// Default global singleton cache engine instance
const cache = new CacheEngine();

export {
  // Main Middleware & Wrappers
  cacheMiddleware,
  withCache,
  withEdgeCache,

  // Global Singleton
  cache,

  // Core Classes
  CacheEngine,
  BaseStore,
  MemoryStore,
  FileStore,
  TieredStore,

  // Utilities
  detectEnvironment
};

export default {
  cacheMiddleware,
  withCache,
  withEdgeCache,
  cache,
  CacheEngine,
  BaseStore,
  MemoryStore,
  FileStore,
  TieredStore,
  detectEnvironment
};
