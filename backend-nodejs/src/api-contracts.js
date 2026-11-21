/**
 * ==============================================================================
 * MAIN API SPECIFICATION & CONTRACTS
 * Contains all API endpoints, request body types/schemas, and response body types.
 * ==============================================================================
 */

export const API_METADATA = {
  title: 'Cloudinary Multi-Account & Sharded Database Drive API',
  version: '1.0.0',
  description: 'Enterprise REST API integrating Cloudinary Multi-Account, MongoShard distributed database, and OmniCache engine.',
  author: 'Google Antigravity Engineering',
  baseUrl: '/api'
};

/**
 * ------------------------------------------------------------------------------
 * ALL REGISTERED API ENDPOINTS
 * ------------------------------------------------------------------------------
 */
export const API_ENDPOINTS = [
  // 1. Authentication
  {
    path: '/api/auth/login',
    method: 'POST',
    summary: 'Authenticate user with credentials matched from .env file',
    authRequired: false,
    requestBodyType: 'LoginRequestBody',
    responseBodyType: 'LoginSuccessResponse'
  },
  {
    path: '/api/auth/me',
    method: 'GET',
    summary: 'Retrieve authenticated user session info',
    authRequired: true,
    responseBodyType: 'AuthUserResponse'
  },

  // 2. File Operations
  {
    path: '/api/files/upload',
    method: 'POST',
    summary: 'Upload one or multiple files to Cloudinary (multi-account) and store rich metadata in sharded MongoDB',
    authRequired: true,
    contentType: 'multipart/form-data',
    requestBodyType: 'FileUploadRequestBody',
    responseBodyType: 'FileUploadResponse'
  },
  {
    path: '/api/files',
    method: 'GET',
    summary: 'List files with filtering by folder, extension, mimeType, search, and pagination (cached)',
    authRequired: true,
    queryParamsType: 'FileListQueryParams',
    responseBodyType: 'FileListResponse'
  },
  {
    path: '/api/files/:id',
    method: 'GET',
    summary: 'Get full metadata for a specific file by ID (cached)',
    authRequired: true,
    pathParamsType: 'FileIdParam',
    responseBodyType: 'FileDetailResponse'
  },
  {
    path: '/api/files/:id/move',
    method: 'PATCH',
    summary: 'Move file to a new virtual folder or rename file (folder structure is maintained in DB, not Cloudinary)',
    authRequired: true,
    pathParamsType: 'FileIdParam',
    requestBodyType: 'MoveFileRequestBody',
    responseBodyType: 'MoveFileResponse'
  },
  {
    path: '/api/files/:id/metadata',
    method: 'PATCH',
    summary: 'Update file tags, description, or custom metadata fields',
    authRequired: true,
    pathParamsType: 'FileIdParam',
    requestBodyType: 'UpdateFileMetadataRequestBody',
    responseBodyType: 'FileDetailResponse'
  },
  {
    path: '/api/files/:id',
    method: 'DELETE',
    summary: 'Delete file from Cloudinary (using owning account) AND delete from MongoDB database',
    authRequired: true,
    pathParamsType: 'FileIdParam',
    responseBodyType: 'DeleteFileResponse'
  },
  {
    path: '/api/files/:id/transform',
    method: 'GET',
    summary: 'Generate an on-the-fly transformed Cloudinary CDN delivery URL (resize, crop, format, quality)',
    authRequired: true,
    pathParamsType: 'FileIdParam',
    queryParamsType: 'TransformQueryParams',
    responseBodyType: 'TransformUrlResponse'
  },
  {
    path: '/api/files/batch-delete',
    method: 'POST',
    summary: 'Batch delete multiple files from Cloudinary and database',
    authRequired: true,
    requestBodyType: 'BatchDeleteRequestBody',
    responseBodyType: 'BatchDeleteResponse'
  },

  // 3. Virtual Folder Structure (Database-only folder hierarchy)
  {
    path: '/api/folders',
    method: 'POST',
    summary: 'Create a new virtual folder in the database',
    authRequired: true,
    requestBodyType: 'CreateFolderRequestBody',
    responseBodyType: 'CreateFolderResponse'
  },
  {
    path: '/api/folders',
    method: 'GET',
    summary: 'List all virtual folders or get complete hierarchical folder tree (cached)',
    authRequired: true,
    queryParamsType: 'FolderListQueryParams',
    responseBodyType: 'FolderListResponse'
  },
  {
    path: '/api/folders/contents',
    method: 'GET',
    summary: 'Get both subfolders and files contained in a specific folder path (cached)',
    authRequired: true,
    queryParamsType: 'FolderContentsQueryParams',
    responseBodyType: 'FolderContentsResponse'
  },
  {
    path: '/api/folders/move',
    method: 'PATCH',
    summary: 'Move or rename a virtual folder (cascades path updates to all nested child files and folders)',
    authRequired: true,
    requestBodyType: 'MoveFolderRequestBody',
    responseBodyType: 'MoveFolderResponse'
  },
  {
    path: '/api/folders',
    method: 'DELETE',
    summary: 'Delete a virtual folder and optionally delete all files within it from Cloudinary and DB',
    authRequired: true,
    queryParamsType: 'DeleteFolderQueryParams',
    responseBodyType: 'DeleteFolderResponse'
  },

  // 4. Multi-Account Cloudinary & Storage Analytics
  {
    path: '/api/storage/accounts',
    method: 'GET',
    summary: 'List all configured Cloudinary accounts with status and quotas',
    authRequired: true,
    responseBodyType: 'StorageAccountsResponse'
  },
  {
    path: '/api/storage/accounts',
    method: 'POST',
    summary: 'Dynamically register a new Cloudinary account or tenant',
    authRequired: true,
    requestBodyType: 'RegisterAccountRequestBody',
    responseBodyType: 'RegisterAccountResponse'
  },
  {
    path: '/api/storage/analytics',
    method: 'GET',
    summary: 'Cross-account aggregate analytics (storage used, format distributions, bandwidth)',
    authRequired: true,
    responseBodyType: 'StorageAnalyticsResponse'
  },

  // 5. Caching & Cache Management
  {
    path: '/api/cache/stats',
    method: 'GET',
    summary: 'Get OmniCache engine statistics and configuration',
    authRequired: true,
    responseBodyType: 'CacheStatsResponse'
  },
  {
    path: '/api/cache/purge',
    method: 'POST',
    summary: 'Manually purge the OmniCache cache store',
    authRequired: true,
    requestBodyType: 'CachePurgeRequestBody',
    responseBodyType: 'CachePurgeResponse'
  },

  // 6. Database Analytics & Dashboard Overview
  {
    path: '/api/dashboard',
    method: 'GET',
    summary: 'Comprehensive dashboard overview aggregating storage metrics, counts, category breakdowns, folder distributions, multi-account usage, recent uploads, and storage hotspots (live, real-time)',
    authRequired: true,
    responseBodyType: 'DashboardOverviewResponse'
  },
  {
    path: '/api/dashboard/overview',
    method: 'GET',
    summary: 'Comprehensive dashboard overview aggregating storage metrics, counts, category breakdowns, folder distributions, multi-account usage, recent uploads, and storage hotspots (live, real-time)',
    authRequired: true,
    responseBodyType: 'DashboardOverviewResponse'
  },
  {
    path: '/api/dashboard/stats',
    method: 'GET',
    summary: 'Lightweight summary KPI counters: total files, total storage consumed, total folders, average file size (live, real-time)',
    authRequired: true,
    responseBodyType: 'DashboardStatsResponse'
  },
  {
    path: '/api/dashboard/categories',
    method: 'GET',
    summary: 'Storage and file count breakdown grouped by MIME category (Images, Videos, Documents, Audio, Archives, Code, etc.) (cached)',
    authRequired: true,
    responseBodyType: 'DashboardCategoriesResponse'
  },
  {
    path: '/api/dashboard/storage-hotspots',
    method: 'GET',
    summary: 'Top largest files consuming storage space in the database (cached)',
    authRequired: true,
    queryParamsType: 'DashboardHotspotsQueryParams',
    responseBodyType: 'DashboardHotspotsResponse'
  },
  {
    path: '/api/dashboard/recent-activity',
    method: 'GET',
    summary: 'Recent upload events and daily upload activity timeline (cached)',
    authRequired: true,
    responseBodyType: 'DashboardRecentActivityResponse'
  },

  // 7. Contracts & Documentation
  {
    path: '/api/docs',
    method: 'GET',
    summary: 'Retrieve this full API Contract Specification with all types and schemas',
    authRequired: false,
    responseBodyType: 'ApiContractsResponse'
  },
  {
    path: '/api/health',
    method: 'GET',
    summary: 'System health check for server, database sharding cluster, and Cloudinary accounts',
    authRequired: false,
    responseBodyType: 'HealthCheckResponse'
  }
];

/**
 * ------------------------------------------------------------------------------
 * ALL REQUEST BODY & PARAMETER TYPES / SCHEMAS
 * ------------------------------------------------------------------------------
 */
export const REQUEST_TYPES = {
  LoginRequestBody: {
    type: 'object',
    required: ['username', 'password'],
    properties: {
      username: {
        type: 'string',
        description: 'Username matched against AUTH_USERNAME in .env',
        example: 'admin'
      },
      password: {
        type: 'string',
        description: 'Password matched against AUTH_PASSWORD in .env',
        example: 'adminpassword123'
      }
    }
  },

  FileUploadRequestBody: {
    type: 'multipart/form-data',
    description: 'Upload files via multipart boundary. Accepts single or multiple files in "file" or "files" fields.',
    properties: {
      file: {
        type: 'binary',
        description: 'Single binary file payload'
      },
      files: {
        type: 'array',
        items: { type: 'binary' },
        description: 'Multiple binary file payloads'
      },
      folderPath: {
        type: 'string',
        default: '/',
        description: 'Target virtual folder in the database (e.g. "/documents" or "/photos/2026"). Note: Cloudinary stores assets flat without folders.',
        example: '/documents/reports'
      },
      account: {
        type: 'string',
        default: 'primary',
        description: 'Cloudinary account to target ("primary", "backup", or auto-failover)',
        example: 'primary'
      },
      tags: {
        type: 'string|array',
        description: 'Comma-separated tags or array of strings',
        example: 'finance,q3,important'
      },
      description: {
        type: 'string',
        description: 'Optional file description',
        example: 'Q3 Financial Review PDF'
      }
    }
  },

  FileListQueryParams: {
    type: 'object',
    properties: {
      folderPath: {
        type: 'string',
        description: 'Filter files by exact virtual folder path',
        example: '/documents/reports'
      },
      extension: {
        type: 'string',
        description: 'Filter by file extension (e.g. ".pdf", ".png")',
        example: '.pdf'
      },
      mimeType: {
        type: 'string',
        description: 'Filter by MIME type',
        example: 'application/pdf'
      },
      search: {
        type: 'string',
        description: 'Search filename, original name, or description',
        example: 'report'
      },
      page: {
        type: 'integer',
        default: 1,
        example: 1
      },
      limit: {
        type: 'integer',
        default: 20,
        example: 20
      },
      sortBy: {
        type: 'string',
        enum: ['createdAt', 'size', 'name'],
        default: 'createdAt',
        example: 'createdAt'
      },
      sortOrder: {
        type: 'string',
        enum: ['asc', 'desc'],
        default: 'desc',
        example: 'desc'
      }
    }
  },

  FileIdParam: {
    type: 'object',
    required: ['id'],
    properties: {
      id: {
        type: 'string',
        description: 'The unique file ID in MongoDB (e.g. "file_1763539200000_abc123_report")',
        example: 'file_1763539200000_abc123_report'
      }
    }
  },

  MoveFileRequestBody: {
    type: 'object',
    properties: {
      newFolderPath: {
        type: 'string',
        description: 'New virtual folder path in the database',
        example: '/archive/2026'
      },
      newFileName: {
        type: 'string',
        description: 'Optional new display name for the file',
        example: 'Q3_Final_Approved_Report.pdf'
      }
    }
  },

  UpdateFileMetadataRequestBody: {
    type: 'object',
    properties: {
      tags: {
        type: 'array',
        items: { type: 'string' },
        example: ['reviewed', 'archived']
      },
      description: {
        type: 'string',
        example: 'Updated description'
      },
      customMeta: {
        type: 'object',
        example: { project: 'Atlas', confidential: true }
      }
    }
  },

  BatchDeleteRequestBody: {
    type: 'object',
    required: ['fileIds'],
    properties: {
      fileIds: {
        type: 'array',
        items: { type: 'string' },
        example: ['file_1763539200000_1', 'file_1763539200000_2']
      }
    }
  },

  TransformQueryParams: {
    type: 'object',
    properties: {
      width: { type: 'integer', example: 500 },
      height: { type: 'integer', example: 500 },
      crop: { type: 'string', enum: ['fill', 'thumb', 'fit', 'scale', 'crop'], default: 'fill' },
      format: { type: 'string', enum: ['webp', 'avif', 'png', 'jpg', 'auto'], default: 'auto' },
      quality: { type: 'string|integer', default: 'auto', example: 'auto' },
      gravity: { type: 'string', default: 'auto', example: 'auto' }
    }
  },

  CreateFolderRequestBody: {
    type: 'object',
    required: ['path'],
    properties: {
      path: {
        type: 'string',
        description: 'Full virtual folder path in the database (e.g. "/documents" or "/work/project")',
        example: '/documents/work'
      },
      description: {
        type: 'string',
        example: 'Work related documents'
      }
    }
  },

  FolderListQueryParams: {
    type: 'object',
    properties: {
      tree: {
        type: 'boolean',
        default: false,
        description: 'If true, returns a nested folder tree structure',
        example: true
      }
    }
  },

  FolderContentsQueryParams: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        default: '/',
        description: 'The virtual folder path whose immediate subfolders and files should be returned',
        example: '/documents'
      }
    }
  },

  MoveFolderRequestBody: {
    type: 'object',
    required: ['currentPath', 'newPath'],
    properties: {
      currentPath: {
        type: 'string',
        description: 'Existing folder path',
        example: '/documents/old_project'
      },
      newPath: {
        type: 'string',
        description: 'Target folder path. Automatically updates all nested subfolders and files.',
        example: '/archive/2026/old_project'
      }
    }
  },

  DeleteFolderQueryParams: {
    type: 'object',
    required: ['path'],
    properties: {
      path: {
        type: 'string',
        description: 'Folder path to delete',
        example: '/temp_folder'
      },
      recursive: {
        type: 'boolean',
        default: false,
        description: 'If true, deletes all contained files from Cloudinary and MongoDB',
        example: true
      }
    }
  },

  RegisterAccountRequestBody: {
    type: 'object',
    required: ['name', 'configOrToken'],
    properties: {
      name: {
        type: 'string',
        description: 'Unique account name or tenant identifier',
        example: 'marketing_cloud'
      },
      configOrToken: {
        type: 'string|object',
        description: 'Cloudinary connection URL, developer test token ("test_token_tenant"), or config object',
        example: 'test_token_marketing'
      },
      isDefault: {
        type: 'boolean',
        default: false
      },
      tags: {
        type: 'array',
        items: { type: 'string' },
        example: ['marketing', 'campaigns']
      }
    }
  },

  CachePurgeRequestBody: {
    type: 'object',
    properties: {
      key: {
        type: 'string',
        description: 'Optional cache key. If omitted, completely purges all cached entries.',
        example: '/api/files'
      }
    }
  },

  DashboardHotspotsQueryParams: {
    type: 'object',
    properties: {
      limit: {
        type: 'integer',
        default: 10,
        description: 'Number of largest files to retrieve (1-50)',
        example: 10
      }
    }
  }
};

/**
 * ------------------------------------------------------------------------------
 * ALL RESPONSE BODY TYPES & REAL-WORLD EXAMPLES
 * ------------------------------------------------------------------------------
 */
export const RESPONSE_TYPES = {
  LoginSuccessResponse: {
    status: 200,
    example: {
      success: true,
      message: 'Authentication successful',
      token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
      tokenType: 'Bearer',
      expiresIn: '24h',
      user: {
        username: 'admin',
        name: 'Administrator',
        email: 'admin@cloudvault.internal',
        role: 'Super Administrator',
        department: 'Engineering & Cloud Architecture',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
        phone: '+1 (555) 019-2834'
      }
    }
  },

  AuthUserResponse: {
    status: 200,
    example: {
      success: true,
      user: {
        username: 'admin',
        name: 'Administrator',
        email: 'admin@cloudvault.internal',
        role: 'Super Administrator',
        department: 'Engineering & Cloud Architecture',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
        phone: '+1 (555) 019-2834',
        tokenInfo: {
          sub: 'admin',
          issuedAt: '2026-11-20T04:30:00.000Z',
          expiresAt: '2026-11-21T04:30:00.000Z'
        }
      }
    }
  },

  FileUploadResponse: {
    status: 201,
    example: {
      success: true,
      message: 'Successfully uploaded 1 file(s)',
      uploadedCount: 1,
      files: [
        {
          _id: 'file_1763539200000_abc123_annual_report',
          originalName: 'annual_report.pdf',
          fileName: 'annual_report.pdf',
          extension: '.pdf',
          mimeType: 'application/pdf',
          size: 2457600,
          sizeFormatted: '2.34 MB',
          folderPath: '/documents/reports',
          publicUrl: 'https://res.cloudinary.com/dd5rsnbgi/image/upload/v1763539200/file_1763539200000_abc123_annual_report.pdf',
          cloudinaryPublicId: 'file_1763539200000_abc123_annual_report',
          cloudinaryAccount: 'primary',
          cloudinaryResourceType: 'raw',
          tags: ['finance', 'q3'],
          description: 'Q3 Financial Review PDF',
          createdAt: '2026-11-19T08:15:00.000Z',
          updatedAt: '2026-11-19T08:15:00.000Z'
        }
      ]
    }
  },

  FileListResponse: {
    status: 200,
    example: {
      success: true,
      pagination: {
        total: 15,
        page: 1,
        limit: 20,
        pages: 1
      },
      filters: {
        folderPath: '/documents',
        extension: null
      },
      files: [
        {
          _id: 'file_1763539200000_abc123_annual_report',
          originalName: 'annual_report.pdf',
          fileName: 'annual_report.pdf',
          extension: '.pdf',
          mimeType: 'application/pdf',
          size: 2457600,
          sizeFormatted: '2.34 MB',
          folderPath: '/documents/reports',
          publicUrl: 'https://res.cloudinary.com/dd5rsnbgi/image/upload/v1763539200/file_1763539200000_abc123_annual_report.pdf',
          cloudinaryPublicId: 'file_1763539200000_abc123_annual_report',
          cloudinaryAccount: 'primary',
          createdAt: '2026-11-19T08:15:00.000Z'
        }
      ]
    }
  },

  FileDetailResponse: {
    status: 200,
    example: {
      success: true,
      file: {
        _id: 'file_1763539200000_abc123_annual_report',
        originalName: 'annual_report.pdf',
        fileName: 'annual_report.pdf',
        extension: '.pdf',
        mimeType: 'application/pdf',
        size: 2457600,
        sizeFormatted: '2.34 MB',
        folderPath: '/documents/reports',
        publicUrl: 'https://res.cloudinary.com/dd5rsnbgi/image/upload/v1763539200/file_1763539200000_abc123_annual_report.pdf',
        cloudinaryPublicId: 'file_1763539200000_abc123_annual_report',
        cloudinaryAccount: 'primary',
        cloudinaryResourceType: 'raw',
        tags: ['finance', 'q3'],
        description: 'Q3 Financial Review PDF',
        metadata: {
          width: null,
          height: null,
          format: 'pdf',
          version: 1763539200
        },
        createdAt: '2026-11-19T08:15:00.000Z',
        updatedAt: '2026-11-19T08:15:00.000Z'
      }
    }
  },

  MoveFileResponse: {
    status: 200,
    example: {
      success: true,
      message: 'File moved successfully',
      file: {
        _id: 'file_1763539200000_abc123_annual_report',
        previousFolderPath: '/documents/reports',
        newFolderPath: '/archive/2026',
        fileName: 'Q3_Final_Approved_Report.pdf',
        updatedAt: '2026-11-19T08:20:00.000Z'
      }
    }
  },

  DeleteFileResponse: {
    status: 200,
    example: {
      success: true,
      message: 'File deleted from Cloudinary and database',
      fileId: 'file_1763539200000_abc123_annual_report',
      cloudinaryDeleted: true,
      accountUsed: 'primary'
    }
  },

  BatchDeleteResponse: {
    status: 200,
    example: {
      success: true,
      message: 'Batch delete completed',
      requestedCount: 2,
      deletedCount: 2,
      details: [
        { fileId: 'file_1', cloudinaryDeleted: true, dbDeleted: true },
        { fileId: 'file_2', cloudinaryDeleted: true, dbDeleted: true }
      ]
    }
  },

  TransformUrlResponse: {
    status: 200,
    example: {
      success: true,
      publicId: 'file_1763539200000_abc123_logo',
      account: 'primary',
      originalUrl: 'https://res.cloudinary.com/dd5rsnbgi/image/upload/file_1763539200000_abc123_logo',
      transformedUrl: 'https://res.cloudinary.com/dd5rsnbgi/image/upload/c_fill,f_auto,h_500,q_auto,w_500/file_1763539200000_abc123_logo',
      transformationsApplied: {
        width: 500,
        height: 500,
        crop: 'fill',
        autoFormat: true,
        quality: 'auto'
      }
    }
  },

  CreateFolderResponse: {
    status: 201,
    example: {
      success: true,
      message: 'Folder created successfully in database',
      folder: {
        _id: 'folder_documents_work',
        name: 'work',
        path: '/documents/work',
        parentPath: '/documents',
        depth: 2,
        createdAt: '2026-11-19T08:10:00.000Z'
      }
    }
  },

  FolderListResponse: {
    status: 200,
    example: {
      success: true,
      totalFolders: 3,
      folders: [
        { _id: 'folder_root', name: 'root', path: '/', parentPath: null, depth: 0 },
        { _id: 'folder_documents', name: 'documents', path: '/documents', parentPath: '/', depth: 1 },
        { _id: 'folder_documents_work', name: 'work', path: '/documents/work', parentPath: '/documents', depth: 2 }
      ]
    }
  },

  FolderContentsResponse: {
    status: 200,
    example: {
      success: true,
      currentPath: '/documents',
      subfolders: [
        { _id: 'folder_documents_work', name: 'work', path: '/documents/work' }
      ],
      files: [
        {
          _id: 'file_1763539200000_abc123_annual_report',
          fileName: 'annual_report.pdf',
          extension: '.pdf',
          sizeFormatted: '2.34 MB',
          publicUrl: 'https://res.cloudinary.com/dd5rsnbgi/image/upload/v1763539200/file_1.pdf'
        }
      ],
      counts: {
        subfoldersCount: 1,
        filesCount: 1
      }
    }
  },

  MoveFolderResponse: {
    status: 200,
    example: {
      success: true,
      message: 'Folder and nested contents moved successfully',
      previousPath: '/documents/old_project',
      newPath: '/archive/2026/old_project',
      affectedSubfoldersCount: 2,
      affectedFilesCount: 5
    }
  },

  DeleteFolderResponse: {
    status: 200,
    example: {
      success: true,
      message: 'Folder deleted successfully',
      deletedPath: '/temp_folder',
      deletedFilesFromCloudinaryCount: 3
    }
  },

  StorageAccountsResponse: {
    status: 200,
    example: {
      success: true,
      defaultAccount: 'primary',
      totalAccounts: 2,
      accounts: [
        {
          name: 'primary',
          cloudName: 'dd5rsnbgi',
          isDefault: true,
          isTestMode: false,
          tags: ['production'],
          quotaThresholdPercent: 85
        },
        {
          name: 'backup',
          cloudName: 'test-developer-cloud',
          isDefault: false,
          isTestMode: true,
          tags: ['failover'],
          quotaThresholdPercent: 85
        }
      ]
    }
  },

  RegisterAccountResponse: {
    status: 201,
    example: {
      success: true,
      message: 'Cloudinary account registered successfully in MultiAccountManager',
      account: {
        name: 'marketing_cloud',
        cloudName: 'test-developer-cloud',
        isDefault: false,
        isTestMode: true
      }
    }
  },

  StorageAnalyticsResponse: {
    status: 200,
    example: {
      success: true,
      totalAccounts: 2,
      combined: {
        storage: { usedBytes: 154857600, usedFormatted: '147.68 MB', usedPercent: 14.7 },
        bandwidth: { usedBytes: 429496729, usedFormatted: '409.6 MB' },
        transformations: { used: 1250, limit: 25000 },
        totalResources: 48
      },
      accounts: [
        { name: 'primary', cloudName: 'dd5rsnbgi', isDefault: true },
        { name: 'backup', cloudName: 'test-developer-cloud', isDefault: false }
      ]
    }
  },

  CacheStatsResponse: {
    status: 200,
    example: {
      success: true,
      cacheEngine: 'OmniCache',
      storeType: 'TieredStore',
      options: {
        ttl: 60,
        swr: 0,
        maxMemoryItems: 1000
      }
    }
  },

  CachePurgeResponse: {
    status: 200,
    example: {
      success: true,
      message: 'Cache purged successfully',
      purgedKey: null
    }
  },

  HealthCheckResponse: {
    status: 200,
    example: {
      status: 'healthy',
      timestamp: '2026-11-19T08:15:00.000Z',
      services: {
        server: 'online',
        databaseSharding: 'connected (3 shards active)',
        cloudinaryMultiAccount: 'configured (2 accounts ready)',
        omniCache: 'active'
      }
    }
  },

  DashboardOverviewResponse: {
    status: 200,
    example: {
      success: true,
      data: {
        summary: {
          totalFiles: 25,
          totalStorageBytes: 157286400,
          totalStorageFormatted: '150.00 MB',
          averageFileSizeBytes: 6291456,
          averageFileSizeFormatted: '6.00 MB',
          totalFolders: 4,
          categoriesCount: 4
        },
        categories: [
          {
            category: 'Images',
            filesCount: 15,
            percentageOfFiles: 60,
            totalBytes: 94371840,
            formattedSize: '90.00 MB',
            percentageOfStorage: 60
          },
          {
            category: 'Documents',
            filesCount: 7,
            percentageOfFiles: 28,
            totalBytes: 52428800,
            formattedSize: '50.00 MB',
            percentageOfStorage: 33.3
          }
        ],
        topExtensions: [
          { extension: '.png', filesCount: 10, totalBytes: 62914560, formattedSize: '60.00 MB', percentageOfStorage: 40 },
          { extension: '.pdf', filesCount: 7, totalBytes: 52428800, formattedSize: '50.00 MB', percentageOfStorage: 33.3 }
        ],
        folderDistribution: [
          { folderPath: '/documents', filesCount: 7, totalBytes: 52428800, formattedSize: '50.00 MB', percentageOfStorage: 33.3 },
          { folderPath: '/photos', filesCount: 15, totalBytes: 94371840, formattedSize: '90.00 MB', percentageOfStorage: 60 }
        ],
        accountDistribution: [
          { account: 'primary', filesCount: 20, totalBytes: 125829120, formattedSize: '120.00 MB', percentageOfStorage: 80 },
          { account: 'backup', filesCount: 5, totalBytes: 31457280, formattedSize: '30.00 MB', percentageOfStorage: 20 }
        ],
        recentUploads: [
          {
            _id: 'file_1795076242793_abc',
            fileName: 'sample_report.txt',
            extension: '.txt',
            size: 68,
            sizeFormatted: '68 B',
            folderPath: '/documents',
            publicUrl: 'https://res.cloudinary.com/...',
            createdAt: '2026-11-19T08:17:22.000Z'
          }
        ],
        largestFiles: [
          {
            _id: 'file_1795076242793_large',
            fileName: 'quarterly_financials.pdf',
            size: 25165824,
            sizeFormatted: '24.00 MB',
            folderPath: '/documents',
            createdAt: '2026-11-19T08:10:00.000Z'
          }
        ],
        activityTimeline: [
          { date: '2026-11-19', filesUploaded: 25, bytesUploaded: 157286400, formattedSize: '150.00 MB' }
        ],
        generatedAt: '2026-11-19T08:25:00.000Z'
      }
    }
  },

  DashboardStatsResponse: {
    status: 200,
    example: {
      success: true,
      stats: {
        totalFiles: 25,
        totalStorageBytes: 157286400,
        totalStorageFormatted: '150.00 MB',
        averageFileSizeBytes: 6291456,
        averageFileSizeFormatted: '6.00 MB',
        totalFolders: 4,
        categoriesCount: 4
      }
    }
  },

  DashboardCategoriesResponse: {
    status: 200,
    example: {
      success: true,
      totalFiles: 25,
      totalStorageFormatted: '150.00 MB',
      categories: [
        { category: 'Images', filesCount: 15, totalBytes: 94371840, formattedSize: '90.00 MB', percentageOfStorage: 60 }
      ]
    }
  },

  DashboardHotspotsResponse: {
    status: 200,
    example: {
      success: true,
      totalStorageFormatted: '150.00 MB',
      largestFiles: [
        { _id: 'file_1', fileName: 'backup.zip', size: 104857600, sizeFormatted: '100.00 MB' }
      ]
    }
  },

  DashboardRecentActivityResponse: {
    status: 200,
    example: {
      success: true,
      recentUploads: [
        { _id: 'file_1', fileName: 'sample.pdf', sizeFormatted: '2.50 MB', createdAt: '2026-11-19T08:20:00.000Z' }
      ],
      activityTimeline: [
        { date: '2026-11-19', filesUploaded: 10, bytesUploaded: 52428800, formattedSize: '50.00 MB' }
      ]
    }
  },

  ErrorResponse: {
    status: 400,
    example: {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request payload',
        details: null,
        timestamp: '2026-11-19T08:15:00.000Z'
      }
    }
  }
};

/**
 * Returns full API contract manifest
 */
export function getApiContracts() {
  return {
    metadata: API_METADATA,
    endpoints: API_ENDPOINTS,
    requestTypes: REQUEST_TYPES,
    responseTypes: RESPONSE_TYPES
  };
}

export default {
  API_METADATA,
  API_ENDPOINTS,
  REQUEST_TYPES,
  RESPONSE_TYPES,
  getApiContracts
};
