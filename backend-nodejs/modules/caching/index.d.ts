import { IncomingMessage, ServerResponse } from 'node:http';

export interface CacheEngineOptions {
  /** Storage driver type. Defaults to 'auto' */
  driver?: 'auto' | 'memory' | 'file' | 'tiered';
  /** Default TTL in seconds. Defaults to 60 */
  ttl?: number;
  /** Stale-While-Revalidate window in seconds. Defaults to 0 (disabled) */
  swr?: number;
  /** Key prefix. Defaults to 'omnicache:' */
  prefix?: string;
  /** Request headers to vary cache by. e.g. ['accept-language'] */
  varyBy?: string[];
  /** Prevent dogpiling by deduplicating concurrent requests. Defaults to true */
  stampedeProtection?: boolean;
  /** Automatically generate and validate ETags for 304 Not Modified. Defaults to true */
  etag?: boolean;
  /** Automatically invalidate matching GET routes on POST/PUT/PATCH/DELETE mutations. Defaults to true */
  autoInvalidateMutations?: boolean;
  /** Custom directory for file store (defaults to /tmp/omnicache in serverless) */
  fileDir?: string;
  /** Max in-memory LRU entries. Defaults to 5000 */
  maxMemoryEntries?: number;
  /** Custom key generation function */
  keyGenerator?: (req: any, options?: any) => string;
  /** Predicate to control whether a response should be cached */
  shouldCache?: (req: any, res: any) => boolean;
}

export interface MiddlewareOptions extends CacheEngineOptions {
  /** Optional custom CacheEngine instance */
  engine?: CacheEngine;
  /** Dynamic tags assigned to this route: (req, res) => string[] or string[] */
  tags?: string[] | ((req: any, res: any) => string[]);
  /** Tags to invalidate when mutations succeed */
  invalidateTagsOnMutation?: string[] | ((req: any, res: any) => string[]);
  /** Respect client Cache-Control: no-cache. Defaults to true */
  respectNoCache?: boolean;
}

export interface CachedRecord<T = any> {
  body: T;
  isStale: boolean;
  status: number;
  headers: Record<string, string>;
  etag?: string;
  cachedAt: number;
  ttl: number;
  tags?: string[];
}

export abstract class BaseStore {
  abstract get<T = any>(key: string): Promise<T | null>;
  abstract set<T = any>(key: string, value: T, options?: { ttl?: number; tags?: string[] }): Promise<boolean>;
  abstract delete(key: string): Promise<boolean>;
  abstract deleteByPattern(pattern: string): Promise<number>;
  abstract deleteByTags(tags: string | string[]): Promise<number>;
  abstract clear(): Promise<void>;
  has(key: string): Promise<boolean>;
  close(): Promise<void>;
}

export class MemoryStore extends BaseStore {
  constructor(options?: { maxSize?: number; defaultTtl?: number; cleanupIntervalMs?: number });
  get<T = any>(key: string): Promise<T | null>;
  set<T = any>(key: string, value: T, options?: { ttl?: number; tags?: string[] }): Promise<boolean>;
  delete(key: string): Promise<boolean>;
  deleteByPattern(pattern: string): Promise<number>;
  deleteByTags(tags: string | string[]): Promise<number>;
  clear(): Promise<void>;
  size(): number;
}

export class FileStore extends BaseStore {
  constructor(options?: { dir?: string; defaultTtl?: number; maxFiles?: number });
  get<T = any>(key: string): Promise<T | null>;
  set<T = any>(key: string, value: T, options?: { ttl?: number; tags?: string[] }): Promise<boolean>;
  delete(key: string): Promise<boolean>;
  deleteByPattern(pattern: string): Promise<number>;
  deleteByTags(tags: string | string[]): Promise<number>;
  clear(): Promise<void>;
}

export class TieredStore extends BaseStore {
  constructor(options?: { l1?: BaseStore; l2?: BaseStore; dir?: string; defaultTtl?: number; maxMemoryEntries?: number });
  get<T = any>(key: string): Promise<T | null>;
  set<T = any>(key: string, value: T, options?: { ttl?: number; tags?: string[] }): Promise<boolean>;
  delete(key: string): Promise<boolean>;
  deleteByPattern(pattern: string): Promise<number>;
  deleteByTags(tags: string | string[]): Promise<number>;
  clear(): Promise<void>;
}

export class CacheEngine {
  constructor(options?: CacheEngineOptions);
  generateKey(req: any): string;
  get<T = any>(key: string): Promise<CachedRecord<T> | null>;
  set<T = any>(key: string, body: T, options?: { ttl?: number; swr?: number; headers?: Record<string, string>; status?: number; tags?: string[] }): Promise<boolean>;
  wrap<T = any>(key: string, fetcher: () => Promise<T>, options?: { ttl?: number; swr?: number; tags?: string[] }): Promise<T>;
  delete(key: string): Promise<boolean>;
  invalidate(pattern: string): Promise<number>;
  invalidateTags(tags: string | string[]): Promise<number>;
  handleMutationInvalidation(req: any): Promise<void>;
  checkFreshness(reqHeaders: Record<string, any>, resHeaders: Record<string, any>): boolean;
  createHeaders(params: any): Record<string, string>;
  getStats(): Record<string, any>;
  close(): Promise<void>;
}

/**
 * Universal auto-caching Express/Connect middleware.
 * Developer only adds: `app.use(cacheMiddleware());`
 */
export function cacheMiddleware(options?: MiddlewareOptions): (req: IncomingMessage, res: ServerResponse, next: (err?: any) => void) => Promise<void>;

/**
 * Higher-order function wrapper for Vercel Serverless Functions and Next.js API Routes (req, res).
 */
export function withCache<THandler extends (...args: any[]) => any>(
  handler: THandler,
  options?: MiddlewareOptions
): THandler;

/**
 * Higher-order function wrapper for Web Fetch API standard (Next.js App Router, Vercel Edge, Cloudflare, Hono).
 */
export function withEdgeCache<THandler extends (request: Request, context?: any) => Promise<Response>>(
  handler: THandler,
  options?: MiddlewareOptions
): THandler;

/** Default global cache engine singleton */
export const cache: CacheEngine;

export interface EnvironmentInfo {
  platform: 'vercel' | 'render' | 'aws-lambda' | 'netlify' | 'cloudflare' | 'google-cloud' | 'node-standalone';
  isVercel: boolean;
  isRender: boolean;
  isAWSLambda: boolean;
  isServerless: boolean;
  defaultCacheDir: string;
}

export function detectEnvironment(): EnvironmentInfo;

declare const defaultExport: {
  cacheMiddleware: typeof cacheMiddleware;
  withCache: typeof withCache;
  withEdgeCache: typeof withEdgeCache;
  cache: typeof cache;
  CacheEngine: typeof CacheEngine;
  BaseStore: typeof BaseStore;
  MemoryStore: typeof MemoryStore;
  FileStore: typeof FileStore;
  TieredStore: typeof TieredStore;
  detectEnvironment: typeof detectEnvironment;
};

export default defaultExport;
