# Enterprise Cloud Drive & Asset Management Backend

Production-ready Node.js & Express REST API integrating:
- **Cloudinary Multi-Account Engine** (`modules/cloudnairy`)
- **MongoShard Distributed Database Cluster** (`modules/database`)
- **OmniCache Zero-Dependency Automatic Caching** (`modules/caching`)

---

## 🚀 Key Features

1. **Environment-Driven Authentication**:
   - `POST /api/auth/login` validates username & password against `AUTH_USERNAME` and `AUTH_PASSWORD` in `.env`.
   - Returns secure JWT Bearer tokens for all protected APIs.
2. **Cloudinary Multi-Account Management**:
   - Manages multiple Cloudinary accounts simultaneously (`primary` with live credentials, `backup` with test token, plus dynamic tenant registration).
   - Smart routing, failover upload, lowest storage routing, and aggregate cross-account analytics.
3. **Database-Only Virtual Folder Hierarchy**:
   - Folders are managed **strictly in the database** (MongoDB), while Cloudinary stores assets in a flat, fast structure.
   - Support for creating folders, listing nested folder trees, moving files/folders, and cascading updates.
4. **Rich Metadata Storage**:
   - Database stores complete file specifications: original name, display name, extension, MIME type, size in bytes & formatted string (KB/MB), public secure URL, Cloudinary public ID, account used, resource type, tags, description, and custom metadata.
5. **Move & Delete Synchronization**:
   - Moving a file simply updates the virtual folder path in MongoDB with zero Cloudinary overhead.
   - Deleting a file deletes the physical asset from Cloudinary (using the specific account that owns it) AND deletes the metadata record from MongoDB.
6. **OmniCache Engine**:
   - Automatic GET route caching with RFC 7232 ETags and 304 Not Modified responses.
   - Automatic cache purging on mutations (upload, move, delete).
7. **Central API Contracts & Documentation**:
   - Central file [src/api-contracts.js](file:///d:/projects/backend-nodejs/src/api-contracts.js) specifies all request body types, parameter types, response body types, and endpoint schemas.
   - Accessible interactively via `GET /api/docs`.

---

## 🛠️ Environment Configuration (`.env`)

```env
PORT=8000
NODE_ENV=development

# Authentication Credentials & User Profile (Returned in /api/auth/me)
AUTH_USERNAME=admin
AUTH_PASSWORD=adminpassword123
AUTH_NAME=Administrator
AUTH_EMAIL=admin@cloudvault.internal
AUTH_ROLE=Super Administrator
AUTH_DEPARTMENT=Engineering & Cloud Architecture
AUTH_AVATAR_URL=https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80
AUTH_PHONE=+1 (555) 019-2834
JWT_SECRET=supersecretjwtkeychangeinprod987654321
JWT_EXPIRES_IN=24h

# MongoDB Sharding Database URI
MONGODB_URI=mongodb://127.0.0.1:27017
DB_NAME=drive_cloud_db

# Cloudinary Configuration
CLOUDINARY_URL=cloudinary://664665687218136:7bFB4-Ui4UAAq8Q2-FtFlgVIaaY@dd5rsnbgi
CLOUDINARY_ACCOUNT_PRIMARY=cloudinary://664665687218136:7bFB4-Ui4UAAq8Q2-FtFlgVIaaY@dd5rsnbgi
```

---

## 📋 Complete API Reference

### 1. Authentication
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/auth/login` | Log in matching `.env` credentials, issues JWT token | No |
| `GET` | `/api/auth/me` | Get current authenticated user profile | Yes (Bearer) |

### 2. Files
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/files/upload` | Upload single/multiple files to Cloudinary & store in MongoDB | Yes (Bearer) |
| `GET` | `/api/files` | List files with folder, extension, mime, search, pagination (cached) | Yes (Bearer) |
| `GET` | `/api/files/:id` | Get specific file metadata by ID (cached) | Yes (Bearer) |
| `PATCH` | `/api/files/:id/move` | Move file to new virtual folder or rename | Yes (Bearer) |
| `PATCH` | `/api/files/:id/metadata` | Update file tags, description, custom metadata | Yes (Bearer) |
| `DELETE` | `/api/files/:id` | Delete asset from Cloudinary and database | Yes (Bearer) |
| `POST` | `/api/files/batch-delete` | Batch delete multiple files from Cloudinary and database | Yes (Bearer) |
| `GET` | `/api/files/:id/transform` | Generate on-the-fly transformed Cloudinary CDN URL | Yes (Bearer) |

### 3. Virtual Folders (Database Hierarchy)
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/folders` | Create a new virtual folder in database | Yes (Bearer) |
| `GET` | `/api/folders` | List all folders or hierarchical tree (`?tree=true`) | Yes (Bearer) |
| `GET` | `/api/folders/contents` | List subfolders and files in path (`?path=/work`) | Yes (Bearer) |
| `PATCH` | `/api/folders/move` | Move/rename folder and cascade updates to child files/folders | Yes (Bearer) |
| `DELETE` | `/api/folders` | Delete folder (with optional `?recursive=true`) | Yes (Bearer) |

### 4. Storage & Multi-Account Management
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/storage/accounts` | List configured Cloudinary accounts and quotas | Yes (Bearer) |
| `POST` | `/api/storage/accounts` | Dynamically register a new Cloudinary account or tenant | Yes (Bearer) |
| `GET` | `/api/storage/analytics` | Cross-account aggregate usage & storage analytics | Yes (Bearer) |

### 5. Caching & Cache Controls
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/cache/stats` | View OmniCache engine metrics and store hit rate | Yes (Bearer) |
| `POST` | `/api/cache/purge` | Clear cache store or specific key | Yes (Bearer) |

### 6. Database Analytics & Dashboard Overview
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/dashboard/overview` | Full dashboard overview (KPI summary, categories, extensions, folders, accounts, hotspots) | Yes (Bearer) |
| `GET` | `/api/dashboard/stats` | High-level summary KPI counters (total files, storage consumed, folder counts) | Yes (Bearer) |
| `GET` | `/api/dashboard/categories` | Storage and files grouped by MIME category (Images, Documents, Videos, etc.) | Yes (Bearer) |
| `GET` | `/api/dashboard/storage-hotspots` | Top largest files consuming storage space in the database | Yes (Bearer) |
| `GET` | `/api/dashboard/recent-activity` | Recent upload timeline and activity logs | Yes (Bearer) |

### 7. System & Contracts
| Method | Route | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api` | API directory and endpoints summary | No |
| `GET` | `/api/docs` | Complete API Contract with all request/response body schemas | No |
| `GET` | `/api/health` | Health status of server, MongoDB shards, Cloudinary, and cache | No |

---

## 🏃 Running the Project

```bash
# Start server in watch mode
pnpm dev

# Start server in production mode
pnpm start

# Run end-to-end automated test suite
pnpm test
```
