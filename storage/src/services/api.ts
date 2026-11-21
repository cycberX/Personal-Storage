/**
 * API Service for Cloudinary Multi-Account & Sharded Database Drive API
 * Contracts matched directly with http://localhost:8000/api/docs
 */

export interface ApiFolder {
  _id: string;
  name: string;
  path: string;
  parentPath: string | null;
  depth: number;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiFile {
  _id: string;
  originalName?: string;
  fileName: string;
  extension: string;
  mimeType?: string;
  size: number;
  sizeFormatted: string;
  folderPath: string;
  publicUrl: string;
  cloudinaryPublicId?: string;
  cloudinaryAccount?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FolderContentsResponse {
  success: boolean;
  currentPath: string;
  subfolders: ApiFolder[];
  files: ApiFile[];
  counts: {
    subfoldersCount: number;
    filesCount: number;
  };
}

export interface StorageAnalyticsResponse {
  success: boolean;
  totalAccounts: number;
  combined: {
    storage: {
      usedBytes: number;
      usedFormatted: string;
      usedMB?: number;
      usedGB?: number;
      limitBytes: number;
      limitFormatted: string;
      usedPercent: number;
    };
    bandwidth: {
      usedBytes: number;
      usedFormatted: string;
      limitBytes?: number;
      limitFormatted?: string;
      usedPercent?: number;
    };
    transformations: {
      usedCount: number;
      limitCount: number;
    };
    totalResources: number;
  };
  accounts: {
    name: string;
    cloudName: string;
    isDefault: boolean;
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
  }[];
  quotaAlerts?: string[];
}

export interface CacheStatsResponse {
  success: boolean;
  cacheEngine: string;
  storeType: string;
  options: {
    ttl?: number;
    swr?: number;
    maxMemoryItems?: number;
  };
}

export interface DashboardCategoryBreakdown {
  category: string;
  filesCount: number;
  percentageOfFiles: number;
  totalBytes: number;
  formattedSize: string;
  percentageOfStorage: number;
}

export interface DashboardExtensionBreakdown {
  extension: string;
  filesCount: number;
  totalBytes: number;
  formattedSize: string;
  percentageOfStorage: number;
}

export interface DashboardFolderDistribution {
  folderPath: string;
  filesCount: number;
  totalBytes: number;
  formattedSize: string;
  percentageOfStorage: number;
}

export interface DashboardAccountDistribution {
  account: string;
  filesCount: number;
  totalBytes: number;
  formattedSize: string;
  percentageOfStorage: number;
}

export interface DashboardActivityTimeline {
  date: string;
  filesUploaded: number;
  totalBytesUploaded: number;
  formattedBytesUploaded: string;
}

export interface DashboardSummary {
  totalFiles: number;
  totalStorageBytes: number;
  totalStorageFormatted: string;
  totalFolders: number;
  averageFileSizeBytes: number;
  averageFileSizeFormatted: string;
}

export interface DashboardOverviewData {
  summary: DashboardSummary;
  categories: DashboardCategoryBreakdown[];
  topExtensions: DashboardExtensionBreakdown[];
  folderDistribution: DashboardFolderDistribution[];
  accountDistribution: DashboardAccountDistribution[];
  recentUploads: ApiFile[];
  largestFiles: ApiFile[];
  activityTimeline: DashboardActivityTimeline[];
  generatedAt: string;
}

export interface DashboardOverviewResponse {
  success: boolean;
  data: DashboardOverviewData;
}

const getApiBase = (): string => {
  // 1. Read Vite environment variable if configured
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    if (import.meta.env.VITE_API_BASE_URL) {
      return import.meta.env.VITE_API_BASE_URL;
    }
    if (import.meta.env.VITE_API_URL) {
      return import.meta.env.VITE_API_URL;
    }
  }

  // 2. Intelligent browser hostname / port detection fallback
  if (typeof window !== 'undefined') {
    if (window.location.port === '3000') {
      return '/api';
    }
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return 'http://localhost:8000/api';
    }
  }
  return 'http://localhost:8000/api';
};

const API_BASE = getApiBase();
const TOKEN_KEY = 'sanos_jwt_token';

class DriveApiService {
  private token: string | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem(TOKEN_KEY);
    }
  }

  public setToken(token: string) {
    this.token = token;
    if (typeof window !== 'undefined') {
      localStorage.setItem(TOKEN_KEY, token);
    }
  }

  public getToken(): string | null {
    if (!this.token && typeof window !== 'undefined') {
      this.token = localStorage.getItem(TOKEN_KEY);
    }
    return this.token;
  }

  /**
   * Automatically ensure valid JWT authentication with server
   */
  public async ensureAuth(): Promise<string> {
    const existing = this.getToken();
    if (existing) {
      return existing;
    }

    const defaultUsername =
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_DEFAULT_USERNAME) || 'sanskar';
    const defaultPassword =
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_DEFAULT_PASSWORD) || 'Sanskar19@';

    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: defaultUsername, password: defaultPassword }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.token) {
          this.setToken(data.token);
          return data.token;
        }
      } else {
        // Fallback for admin credentials if configured
        const adminRes = await fetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'admin', password: 'adminpassword123' }),
        });
        if (adminRes.ok) {
          const adminData = await adminRes.json();
          if (adminData.token) {
            this.setToken(adminData.token);
            return adminData.token;
          }
        }
      }
    } catch (err) {
      console.warn('Backend login attempt failed:', err);
    }

    return '';
  }

  /**
   * Fetch authenticated user profile from /api/auth/me
   */
  public async getMe(): Promise<{ success: boolean; user?: any }> {
    try {
      const res = await this.fetchWithAuth('/auth/me');
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error('getMe error:', err);
      return { success: false };
    }
  }

  private async fetchWithAuth(endpoint: string, options: RequestInit = {}): Promise<Response> {
    const token = await this.ensureAuth();
    const headers = new Headers(options.headers || {});
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    // Default to no-store/no-cache so client never receives an empty 304 Not Modified
    if (!headers.has('Cache-Control')) {
      headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
    if (!headers.has('Pragma')) {
      headers.set('Pragma', 'no-cache');
    }

    const res = await fetch(`${API_BASE}${endpoint}`, {
      cache: 'no-store',
      ...options,
      headers,
    });

    if (res.status === 401) {
      // Re-authenticate on token expiry
      this.token = null;
      if (typeof window !== 'undefined') localStorage.removeItem(TOKEN_KEY);
      const newToken = await this.ensureAuth();
      if (newToken) {
        headers.set('Authorization', `Bearer ${newToken}`);
        return fetch(`${API_BASE}${endpoint}`, { cache: 'no-store', ...options, headers });
      }
    }

    return res;
  }

  // --- FOLDERS API ---

  public async getFolders(tree = false): Promise<ApiFolder[]> {
    try {
      const res = await this.fetchWithAuth(`/folders${tree ? '?tree=true' : ''}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const data = await res.json();
      return data.folders || [];
    } catch (err) {
      console.error('getFolders error:', err);
      return [];
    }
  }

  public async getFolderContents(folderPath = '/'): Promise<FolderContentsResponse> {
    try {
      const pathParam = encodeURIComponent(folderPath);
      const res = await this.fetchWithAuth(`/folders/contents?path=${pathParam}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error('getFolderContents error:', err);
      return {
        success: false,
        currentPath: folderPath,
        subfolders: [],
        files: [],
        counts: { subfoldersCount: 0, filesCount: 0 },
      };
    }
  }

  public async createFolder(path: string, description = ''): Promise<{ success: boolean; folder?: ApiFolder; error?: string }> {
    try {
      const res = await this.fetchWithAuth('/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, description }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Failed to create folder');
      return { success: true, folder: data.folder };
    } catch (err: any) {
      return { success: false, error: err.message || 'Error creating folder' };
    }
  }

  public async moveFolder(currentPath: string, newPath: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await this.fetchWithAuth('/folders/move', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPath, newPath }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Failed to move folder');
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Error moving folder' };
    }
  }

  public async deleteFolder(path: string, deleteFiles = true): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await this.fetchWithAuth(`/folders?path=${encodeURIComponent(path)}&deleteFiles=${deleteFiles}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Failed to delete folder');
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Error deleting folder' };
    }
  }

  // --- FILES API ---

  public async getFiles(params?: { folderPath?: string; search?: string; extension?: string; page?: number; limit?: number }) {
    try {
      const query = new URLSearchParams();
      if (params?.folderPath) query.set('folderPath', params.folderPath);
      if (params?.search) query.set('search', params.search);
      if (params?.extension) query.set('extension', params.extension);
      if (params?.page) query.set('page', params.page.toString());
      if (params?.limit) query.set('limit', params.limit.toString());

      const res = await this.fetchWithAuth(`/files?${query.toString()}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error('getFiles error:', err);
      return { success: false, files: [], pagination: { total: 0 } };
    }
  }

  public async uploadFiles(files: File[], folderPath = '/', account = 'primary'): Promise<{ success: boolean; files?: ApiFile[]; error?: string }> {
    try {
      const formData = new FormData();
      files.forEach((file) => formData.append('files', file));
      formData.append('folderPath', folderPath);
      formData.append('account', account);

      const res = await this.fetchWithAuth('/files/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'File upload failed');
      return { success: true, files: data.files };
    } catch (err: any) {
      return { success: false, error: err.message || 'Error uploading file' };
    }
  }

  public async moveFile(fileId: string, folderPath: string, newFileName?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await this.fetchWithAuth(`/files/${fileId}/move`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newFolderPath:folderPath, newFileName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Failed to move file');
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Error moving file' };
    }
  }

  public async deleteFile(fileId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await this.fetchWithAuth(`/files/${fileId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Failed to delete file');
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Error deleting file' };
    }
  }

  // --- STORAGE & ANALYTICS API ---

  public async getAnalytics(): Promise<StorageAnalyticsResponse | null> {
    try {
      const res = await this.fetchWithAuth('/storage/analytics');
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error('getAnalytics error:', err);
      return null;
    }
  }

  public async getAccounts() {
    try {
      const res = await this.fetchWithAuth('/storage/accounts');
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error('getAccounts error:', err);
      return { success: false, accounts: [] };
    }
  }

  public async getCacheStats(): Promise<CacheStatsResponse | null> {
    try {
      const res = await this.fetchWithAuth('/cache/stats');
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error('getCacheStats error:', err);
      return null;
    }
  }

  public async purgeCache(): Promise<boolean> {
    try {
      const res = await this.fetchWithAuth('/cache/purge', {
        method: 'POST',
      });
      return res.ok;
    } catch (err) {
      console.error('purgeCache error:', err);
      return false;
    }
  }

  // --- DASHBOARD TELEMETRY & OVERVIEW APIS ---

  /**
   * Get comprehensive dashboard overview metrics (always returns 200 OK live data, never 304)
   */
  public async getDashboardOverview(): Promise<DashboardOverviewResponse | null> {
    try {
      const res = await this.fetchWithAuth('/dashboard/overview');
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error('getDashboardOverview error:', err);
      return null;
    }
  }

  /**
   * Get fast lightweight KPI stats counters
   */
  public async getDashboardStats(): Promise<{ success: boolean; stats: DashboardSummary } | null> {
    try {
      const res = await this.fetchWithAuth('/dashboard/stats');
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error('getDashboardStats error:', err);
      return null;
    }
  }

  /**
   * Get storage distribution grouped by MIME category
   */
  public async getDashboardCategories(): Promise<{
    success: boolean;
    totalFiles: number;
    totalStorageFormatted: string;
    categories: DashboardCategoryBreakdown[];
  } | null> {
    try {
      const res = await this.fetchWithAuth('/dashboard/categories');
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error('getDashboardCategories error:', err);
      return null;
    }
  }

  /**
   * Get top storage hotspots (largest files)
   */
  public async getDashboardHotspots(
    limit = 10
  ): Promise<{ success: boolean; totalStorageFormatted: string; largestFiles: ApiFile[] } | null> {
    try {
      const res = await this.fetchWithAuth(`/dashboard/storage-hotspots?limit=${limit}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error('getDashboardHotspots error:', err);
      return null;
    }
  }

  /**
   * Get recent file upload events and activity timeline
   */
  public async getDashboardRecentActivity(): Promise<{
    success: boolean;
    recentUploads: ApiFile[];
    activityTimeline: DashboardActivityTimeline[];
  } | null> {
    try {
      const res = await this.fetchWithAuth('/dashboard/recent-activity');
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error('getDashboardRecentActivity error:', err);
      return null;
    }
  }
}

export const api = new DriveApiService();
