import type { Readable } from 'node:stream';

export interface CloudinaryConfigOptions {
  token?: string;
  url?: string;
  cloudName?: string;
  cloud_name?: string;
  apiKey?: string;
  api_key?: string;
  apiSecret?: string;
  api_secret?: string;
  uploadPreset?: string;
  upload_preset?: string;
  secure?: boolean;
  testMode?: boolean;
  mock?: boolean;
  timeout?: number;
  accounts?: Record<string, string | CloudinaryConfigOptions>;
  defaultAccount?: string;
}

export interface AccountOptions {
  isDefault?: boolean;
  tags?: string[];
  quotaThresholdPercent?: number;
  weight?: number;
}

export interface AccountMetadata {
  name: string;
  cloudName: string;
  isDefault: boolean;
  isTestMode: boolean;
  tags: string[];
  quotaThresholdPercent: number;
}

export interface AggregateUsageAnalytics {
  totalAccounts: number;
  combined: {
    storage: {
      usedBytes: number;
      usedFormatted: string;
      usedMB: number;
      usedGB: number;
      limitBytes: number;
      limitFormatted: string;
      usedPercent: number;
    };
    bandwidth: {
      usedBytes: number;
      usedFormatted: string;
      limitBytes: number;
      limitFormatted: string;
      usedPercent: number;
    };
    transformations: {
      usedCount: number;
      limitCount: number;
    };
    totalResources: number;
  };
  accounts: Array<{
    name: string;
    cloudName: string;
    isDefault?: boolean;
    isTestMode?: boolean;
    plan?: string;
    storage?: {
      usedBytes: number;
      usedFormatted: string;
      limitFormatted: string;
      usedPercent: number;
      contributionPercent?: number;
    };
    bandwidth?: {
      usedBytes: number;
      usedFormatted: string;
      limitFormatted: string;
      usedPercent: number;
    };
    resourcesTotal?: number;
    error?: string;
  }>;
  quotaAlerts: Array<{
    account: string;
    type: 'storage' | 'bandwidth';
    currentPercent: number;
    threshold: number;
  }>;
}

export type ResourceType = 'image' | 'video' | 'raw' | 'auto';
export type DeliveryType = 'upload' | 'private' | 'authenticated' | 'fetch';

export interface UploadOptions {
  public_id?: string;
  folder?: string;
  tags?: string[] | string;
  resource_type?: ResourceType;
  upload_preset?: string;
  overwrite?: boolean;
  use_filename?: boolean;
  unique_filename?: boolean;
  transformation?: string;
  format?: string;
  quality_analysis?: boolean;
  colors?: boolean;
  eager?: string | object[];
  filename?: string;
  mimeType?: string;
  [key: string]: any;
}

export interface ChunkedUploadOptions extends UploadOptions {
  chunk_size?: number;
  onProgress?: (progress: { uploadedBytes: number; totalBytes: number; percent: number }) => void;
}

export interface UploadResult {
  asset_id: string;
  public_id: string;
  version: number;
  version_id?: string;
  signature?: string;
  width?: number;
  height?: number;
  format: string;
  resource_type: ResourceType;
  created_at: string;
  tags: string[];
  bytes: number;
  type: DeliveryType;
  etag?: string;
  url: string;
  secure_url: string;
  folder?: string;
  original_filename?: string;
  [key: string]: any;
}

export interface UrlOptions {
  resourceType?: ResourceType;
  type?: DeliveryType;
  format?: string;
  width?: number | string;
  height?: number | string;
  crop?: 'fill' | 'scale' | 'fit' | 'limit' | 'mfit' | 'pad' | 'lpad' | 'thumb' | 'crop';
  gravity?: 'auto' | 'face' | 'faces' | 'center' | 'north' | 'south' | 'east' | 'west';
  quality?: number | string;
  autoFormat?: boolean;
  dpr?: string | number;
  radius?: string | number;
  effect?: string;
  opacity?: number;
  angle?: number;
  color?: string;
  background?: string;
  version?: number;
  rawTransformation?: string | string[];
  secure?: boolean;
}

export interface StorageMetric {
  usedBytes: number;
  usedFormatted: string;
  usedMB: number;
  usedGB: number;
  limitBytes: number;
  limitFormatted: string;
  remainingBytes: number;
  remainingFormatted: string;
  usedPercent: number;
  creditsUsage: number;
}

export interface AccountUsageAnalytics {
  plan: string;
  lastUpdated: string;
  storage: StorageMetric;
  bandwidth: {
    usedBytes: number;
    usedFormatted: string;
    usedMB: number;
    usedGB: number;
    limitBytes: number;
    limitFormatted: string;
    remainingBytes: number;
    remainingFormatted: string;
    usedPercent: number;
    creditsUsage: number;
  };
  transformations: {
    usedCount: number;
    limitCount: number;
    usedPercent: number;
    creditsUsage: number;
  };
  objects: {
    usedCount: number;
    limitCount: number;
    usedPercent: number;
  };
  credits: {
    used: number;
    limit: number;
    usedPercent: number;
  };
  resourceCounts: {
    image: number;
    video: number;
    raw: number;
    total: number;
  };
  mediaLimits: Record<string, any>;
}

export interface AssetSizeAnalysis {
  publicId: string;
  format: string;
  resourceType: ResourceType;
  dimensions: {
    width: number;
    height: number;
    megapixels: number;
    aspectRatio: number | null;
  };
  size: {
    bytes: number;
    formatted: string;
    mb: number;
    kb: number;
    bytesPerPixel: number | null;
  };
  optimization: {
    recommendation: string;
    estimatedOptimizedBytes: number;
    estimatedOptimizedFormatted: string;
    potentialSavingsBytes: number;
    potentialSavingsFormatted: string;
    potentialSavingsPercent: number;
  };
  createdAt: string;
  secureUrl: string;
}

export interface FolderSizeAnalytics {
  folder: string;
  fileCount: number;
  totalSize: {
    bytes: number;
    formatted: string;
    mb: number;
    gb: number;
  };
  averageSize: {
    bytes: number;
    formatted: string;
    mb: number;
  };
  largestAsset: any | null;
  smallestAsset: any | null;
  formatDistribution: Record<
    string,
    {
      count: number;
      countPercent: number;
      bytes: number;
      formatted: string;
      bytesPercent: number;
    }
  >;
  topHeaviestAssets: Array<{
    public_id: string;
    format: string;
    bytes: number;
    formatted: string;
    secure_url: string;
  }>;
}

export interface FormattedBytes {
  bytes: number;
  value: number;
  unit: string;
  formatted: string;
  inKB: number;
  inMB: number;
  inGB: number;
}

export declare class MultiAccountManager {
  constructor(initialAccounts?: Record<string, string | object>, defaultAccountName?: string);
  readonly size: number;
  register(name: string, configOrToken: string | object | CloudinaryClient, options?: AccountOptions): CloudinaryClient;
  unregister(name: string): boolean;
  has(name: string): boolean;
  get(name?: string): CloudinaryClient;
  use(name: string): CloudinaryClient;
  setDefault(name: string): void;
  getDefaultName(): string | null;
  listAccounts(): AccountMetadata[];
  routeRoundRobin(): { name: string; client: CloudinaryClient };
  routeLowestUsage(): Promise<{ name: string; client: CloudinaryClient; usedPercent: number }>;
  uploadWithFailover(file: string | Buffer, uploadOptions?: UploadOptions, preferredOrder?: string[]): Promise<{ result: any; accountUsed: string; failedAttempts: Array<{ name: string; error: string }> }>;
  deleteFrom(accountName: string, publicIds: string | string[], options?: object): Promise<any>;
  destroyFrom(accountName: string, publicId: string, options?: object): Promise<any>;
  deleteAcrossAllAccounts(publicIds: string | string[], options?: object): Promise<Record<string, any>>;
  getAggregateAnalytics(): Promise<AggregateUsageAnalytics>;
  generateCrossAccountReport(): Promise<string>;
}

export declare class CloudinaryClient {
  constructor(configOrToken?: string | CloudinaryConfigOptions);
  
  accountManager: MultiAccountManager | null;
  uploader: UploadService;
  assets: AssetService;
  urls: UrlService;
  analytics: SizeAnalyticsService;

  account(name?: string): CloudinaryClient;
  registerAccount(name: string, configOrToken: string | object | CloudinaryClient, options?: AccountOptions): CloudinaryClient;
  listAccounts(): AccountMetadata[];
  getAggregateAnalytics(): Promise<AggregateUsageAnalytics>;

  upload(file: string | Buffer | Readable, options?: UploadOptions): Promise<UploadResult>;
  uploadLarge(file: string | Buffer, options?: ChunkedUploadOptions): Promise<UploadResult>;
  get(publicId: string, options?: { resource_type?: ResourceType; type?: DeliveryType; [key: string]: any }): Promise<UploadResult>;
  exists(publicId: string, options?: object): Promise<boolean>;
  list(options?: { resource_type?: ResourceType; prefix?: string; max_results?: number; next_cursor?: string }): Promise<{ resources: UploadResult[]; next_cursor?: string; total_count?: number }>;
  
  delete(publicIds: string | string[], options?: object): Promise<any>;
  deleteMany(publicIds: string[], options?: object): Promise<{ deleted: Record<string, string>; total_deleted: number }>;
  deleteByPrefix(prefix: string, options?: object): Promise<any>;
  deleteByTag(tag: string, options?: object): Promise<any>;
  deleteFolder(folderPath: string, options?: object): Promise<{ deleted_assets?: any; folder_result: any }>;
  destroy(publicId: string, options?: object): Promise<{ result: string }>;

  url(publicId: string, options?: UrlOptions): string;
  getUsage(date?: string): Promise<AccountUsageAnalytics>;
  getFolderAnalytics(folder: string, options?: object): Promise<FolderSizeAnalytics>;
  getHeavyAssets(options?: { limit?: number; folder?: string; resource_type?: ResourceType }): Promise<any[]>;
  ping(): Promise<{ ok: boolean; cloudName: string; isTestMode: boolean; plan?: string; error?: string }>;
}

export declare class AssetService {
  constructor(config: any, httpClient: any, mockProvider?: any);
  get(publicId: string, options?: object): Promise<UploadResult>;
  exists(publicId: string, options?: object): Promise<boolean>;
  list(options?: object): Promise<{ resources: UploadResult[]; next_cursor?: string }>;
  listByFolder(folder: string, options?: object): Promise<{ resources: UploadResult[]; next_cursor?: string }>;
  listByTag(tag: string, options?: object): Promise<{ resources: UploadResult[]; next_cursor?: string }>;
  search(queryOrOptions: string | object): Promise<{ total_count: number; resources: UploadResult[] }>;
  delete(publicIds: string | string[], options?: object): Promise<any>;
  deleteMany(publicIds: string[], options?: object): Promise<{ deleted: Record<string, string>; total_deleted: number }>;
  deleteByPrefix(prefix: string, options?: object): Promise<any>;
  deleteByTag(tag: string, options?: object): Promise<any>;
  deleteFolder(folderPath: string, options?: object): Promise<{ deleted_assets?: any; folder_result: any }>;
  destroy(publicId: string, options?: object): Promise<{ result: string }>;
  deleteDerived(derivedResourceIds: string | string[]): Promise<any>;
  download(publicId: string, options?: UrlOptions): Promise<Buffer>;
}

export declare function createClient(configOrToken?: string | CloudinaryConfigOptions): CloudinaryClient;
export declare function createMultiAccountManager(accounts?: Record<string, string | object>, defaultAccountName?: string): MultiAccountManager;
export default CloudinaryClient;

export declare function formatBytes(bytes: number, decimals?: number): FormattedBytes;
export declare function bytesToMB(bytes: number, decimals?: number): number;
export declare function bytesToGB(bytes: number, decimals?: number): number;
export declare function inferMediaType(filenameOrUrl: string): { resourceType: ResourceType; mimeType: string; extension: string };
