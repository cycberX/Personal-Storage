# Cloudnairy SDK 🚀

> **Production-ready, zero-dependency Cloudinary SDK for Node.js** featuring **Upload**, **Asset Retrieval**, **On-The-Fly Transformations**, **Multi-Account Management**, and an end-to-end **Size & Storage Analytics Suite**.

Designed for modern Node.js (18+) with native `fetch`, native crypto, zero external runtime bloat, and first-class **single-token developer test mode**.

---

## 🌟 Highlights

- ⚡ **Zero External Runtime Dependencies**: Built entirely on standard Node.js native APIs (`fetch`, `crypto`, `fs/promises`).
- 🔑 **Single-Token & Developer Test Mode**: Pass any connection URL, composite string, or test token (`"test_developer_token"`) — the SDK auto-activates an in-memory test engine so developers can test immediately without a live Cloudinary account or credit card.
- 🏢 **Multi-Account Management**: Manage multiple Cloudinary accounts or tenants in one instance with dynamic switching, round-robin routing, lowest-storage routing, automatic failover, and cross-account aggregate analytics.
- 📤 **Complete Upload Suite**:
  - Buffer, local file path, readable stream, base64 data URI, and remote URL.
  - Automatic signed and unsigned uploads (`upload_preset`).
  - Chunked uploads for large assets (`uploadLarge`) with progress callbacks.
  - Batch upload with concurrency limits (`uploadBatch`).
  - Frontend direct upload parameter generator (`createDirectUploadParams`).
- 🔍 **Asset Retrieval & Management**:
  - Get asset details, check existence, search query expressions, list with pagination/prefix/tags, delete, and download.
- 🎨 **URL Builder & Image Transformations**:
  - Automatic modern formats (`f_auto`) and quality compression (`q_auto`).
  - Resizing, cropping modes (`fill`, `thumb`, `crop`, `scale`), face gravity, circular avatars, and effects.
- 📊 **Size & Storage Analytics Suite**:
  - **Account Usage**: Real-time storage, bandwidth, transformation, and credits usage with human-friendly units (`MB`, `GB`, percentage).
  - **Single Asset Inspector**: Dimensions, megapixels, bytes-per-pixel density, and format conversion recommendations.
  - **Folder Size Analytics**: Aggregates total size, file count, average file size, format distributions, and heaviest files per folder.
  - **Top Heavy Assets**: Identifies top N files eating up storage quota.
  - **Optimization Savings Calculator**: Projects bandwidth and storage bytes saved by modern WebP/AVIF and `q_auto`.
  - **ASCII Executive Report**: Ready-to-print or log terminal summaries.

---

## 📦 Installation

```bash
cd cloudnairy
npm install
```

---

## 🚀 Quickstart

### 1. Zero-Setup Developer Test Mode (Just provide a token!)
If you are developing locally, in CI/CD, or testing, simply pass a test token:

```javascript
import { CloudinaryClient } from 'cloudnairy-sdk';

// Handles any test token automatically!
const client = new CloudinaryClient('test_developer_token');

// 1. Upload
const uploaded = await client.upload(Buffer.from('hello world'), {
  public_id: 'sample-logo',
  folder: 'brand'
});
console.log('Secure URL:', uploaded.secure_url);

// 2. Transformed URL
const cdnUrl = client.url(uploaded.public_id, {
  width: 500,
  crop: 'fill',
  autoFormat: true,
  quality: 'auto'
});
console.log('CDN URL:', cdnUrl);

// 3. Storage Analytics
const usage = await client.getUsage();
console.log(`Storage used: ${usage.storage.usedFormatted} (${usage.storage.usedPercent}%)`);
```

### 2. Live Cloudinary Production Setup
Connect using any standard format:

```javascript
// A. Standard Cloudinary URL
const client = new CloudinaryClient('cloudinary://API_KEY:API_SECRET@CLOUD_NAME');

// B. Shorthand strings
const client = new CloudinaryClient('API_KEY:API_SECRET@CLOUD_NAME');
// or
const client = new CloudinaryClient('CLOUD_NAME:API_KEY:API_SECRET');

// C. Configuration Object
const client = new CloudinaryClient({
  cloudName: 'my-cloud',
  apiKey: '1234567890',
  apiSecret: 'secret_key_abc'
});

// D. Environment Variables (CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME, etc.)
const client = new CloudinaryClient();
```

---

## 🏢 Multi-Account Management

Manage multiple SaaS tenants, environments (Production, Staging), or departmental clouds (Marketing, User Content) seamlessly.

```javascript
import { CloudinaryClient } from 'cloudnairy-sdk';

const client = new CloudinaryClient({
  accounts: {
    marketing: 'cloudinary://key1:sec1@cloud-marketing',
    ugc: 'cloudinary://key2:sec2@cloud-ugc',
    enterprise: 'test_token_enterprise'
  },
  defaultAccount: 'marketing'
});

// 1. Switch accounts dynamically
await client.account('ugc').upload(imageBuffer, { folder: 'user-avatars' });
await client.account('marketing').upload(bannerBuffer, { folder: 'campaigns' });

// 2. Register dynamic tenant account
client.registerAccount('tenant_tenant42', 'test_token_tenant42', {
  tags: ['enterprise', 'eu-west']
});

// 3. Smart Routing: Route upload to account with lowest storage usage
const bestAccount = await client.accountManager.routeLowestUsage();
console.log(`Routed to ${bestAccount.name} with ${bestAccount.usedPercent}% usage`);

// 4. Automatic Failover Upload
// If primary account hits rate limits (429) or quota, falls back automatically
const res = await client.accountManager.uploadWithFailover(
  fileBuffer,
  { public_id: 'critical-asset' },
  ['marketing', 'ugc', 'enterprise']
);
console.log(`Uploaded to account: ${res.accountUsed}`);

// 5. Cross-Account Aggregate Analytics
const agg = await client.getAggregateAnalytics();
console.log(`Combined Storage: ${agg.combined.storage.usedFormatted} across ${agg.totalAccounts} accounts`);

// 6. Print Cross-Account Report
console.log(await client.accountManager.generateCrossAccountReport());
```

---

## 📤 Upload Methods

### 1. Upload from Buffer, File, Data URI, Stream, or Remote URL
```javascript
// Local file path
await client.upload('./photos/hero.png', { folder: 'landing' });

// Buffer
await client.upload(Buffer.from(...), { public_id: 'badge' });

// Base64 Data URI
await client.upload('data:image/png;base64,iVBORw0KGgo...', { folder: 'icons' });

// Remote URL
await client.upload('https://images.unsplash.com/...', { folder: 'imports' });
```

### 2. Large File Chunked Upload (`uploadLarge`)
Splits large video or image files into configurable chunks with progress callbacks:
```javascript
await client.uploadLarge('./videos/keynote.mp4', {
  public_id: 'keynote-2026',
  folder: 'events',
  resource_type: 'video',
  chunk_size: 20 * 1024 * 1024, // 20 MB chunks
  onProgress: ({ uploadedBytes, totalBytes, percent }) => {
    console.log(`Upload progress: ${percent}% (${uploadedBytes}/${totalBytes} bytes)`);
  }
});
```

### 3. Batch Upload with Concurrency (`uploadBatch`)
```javascript
const files = [
  { file: './img1.jpg', options: { public_id: 'img1' } },
  { file: './img2.jpg', options: { public_id: 'img2' } },
  { file: './img3.jpg', options: { public_id: 'img3' } }
];

const results = await client.uploader.uploadBatch(files, { folder: 'gallery' }, 3);
// Uploads 3 files concurrently
```

### 4. Direct Browser Upload Parameters (`createDirectUploadParams`)
Generate signed parameters for frontend direct uploads without revealing API secrets:
```javascript
const directParams = client.uploader.createDirectUploadParams({
  folder: 'user-uploads',
  tags: ['profile']
});

// Send directParams to frontend: { url, apiKey, timestamp, signature, params }
```

---

## 🔍 Asset Retrieval & Delivery URLs

### 1. Get Asset Details & Check Existence
```javascript
const asset = await client.get('landing/hero');
console.log(asset.width, asset.height, asset.bytes, asset.format);

const exists = await client.exists('landing/hero'); // true / false
```

### 2. List & Search
```javascript
// List with pagination and prefix
const { resources, next_cursor } = await client.list({
  prefix: 'landing/',
  max_results: 25
});

// List by folder
const folderAssets = await client.assets.listByFolder('campaigns');

// Lucene Search API
const searchRes = await client.assets.search('bytes>1000000 AND format:png');
```

### 3. URL Transformation Pipeline
```javascript
// Optimized Responsive Image
const url = client.url('landing/hero', {
  width: 800,
  height: 500,
  crop: 'fill',
  gravity: 'auto',
  autoFormat: true, // generates 'f_auto'
  quality: 'auto',  // generates 'q_auto'
  format: 'webp'
});

// Specialized Thumbnail & Circular Avatar
const thumb = client.urls.thumbnail('users/avatar-1', 150);
const avatar = client.urls.avatar('users/avatar-1', 120);
```

---

## 🗑️ Complete Deletion Suite

The SDK offers an end-to-end deletion suite covering single, batch, prefix, tag, folder, and multi-tenant deletions:

```javascript
// 1. Single Asset Deletion
await client.delete('brand/old-logo');

// 2. Batch Deletion (Auto-chunks arrays > 100)
await client.deleteMany(['doc-1', 'doc-2', 'doc-3']);

// 3. Immediate Upload API Destruction (Signed POST /destroy)
await client.destroy('temp-user-photo', { invalidate: true });

// 4. Delete by Prefix
await client.deleteByPrefix('temporary-cache/');

// 5. Delete by Tag
await client.deleteByTag('marked-for-removal');

// 6. Delete Entire Folder (deletes assets + removes folder)
await client.deleteFolder('campaigns/spring-2025');

// 7. Multi-Account Deletion
// Delete from specific account
await client.accountManager.deleteFrom('ugc', 'avatar-101');
// Attempt deletion across all registered accounts
await client.accountManager.deleteAcrossAllAccounts('shared-asset-id');
```

---

## 📊 Size & Storage Analytics Suite

### 1. Account Usage Overview
```javascript
const usage = await client.getUsage();

console.log(`Plan:             ${usage.plan}`);
console.log(`Storage Used:     ${usage.storage.usedFormatted} of ${usage.storage.limitFormatted}`);
console.log(`Storage Free:     ${usage.storage.remainingFormatted}`);
console.log(`Storage Used %:   ${usage.storage.usedPercent}%`);
console.log(`Bandwidth Used:   ${usage.bandwidth.usedFormatted}`);
console.log(`Total Resources:  ${usage.resourceCounts.total}`);
```

### 2. Folder Size Analytics
```javascript
const folderData = await client.getFolderAnalytics('campaigns');

console.log(`Files count:   ${folderData.fileCount}`);
console.log(`Total Size:    ${folderData.totalSize.formatted} (${folderData.totalSize.mb} MB)`);
console.log(`Average Size:  ${folderData.averageSize.formatted}`);
console.log(`Format Stats: `, folderData.formatDistribution);
console.log(`Heaviest File: `, folderData.largestAsset);
```

### 3. Top Heaviest Assets Quota Inspector
```javascript
const heavyFiles = await client.getHeavyAssets({ limit: 5 });
heavyFiles.forEach(file => {
  console.log(`#${file.rank} [${file.formatted}] ${file.public_id} (${file.format})`);
});
```

### 4. Modern Format (WebP/AVIF) Savings Calculator
```javascript
const savings = await client.analytics.calculateOptimizationSavings();
console.log(`Potential Storage Saved: ${savings.potentialSavings.formatted} (~${savings.potentialSavings.percent}%)`);
```

### 5. Printable Executive Terminal Report
```javascript
const report = await client.analytics.generateAnalyticsReport();
console.log(report);
```
Outputs:
```text
==========================================================
          CLOUDINARY STORAGE & SIZE ANALYTICS             
==========================================================
Plan:             Free (Developer Test Mode)
Storage Used:     16.41 MB / 25 GB (0.06%)
Storage Free:     24.98 GB
Bandwidth Used:   1.43 MB / 25 GB (0.01%)
Transformations:  24 / 25000 (0.1%)
Total Resources:  4 (Images: 2, Videos: 1, Raw: 1)
----------------------------------------------------------
TOP 5 HEAVIEST ASSETS:
  1. [13.83 MB] marketing/promo-video (mp4)
  2. [1.76 MB] sample-images/hero-banner (jpg)
  3. [529.3 KB] sample-images/avatar-large (png)
  4. [312.5 KB] documents/spec-sheet (pdf)
==========================================================
```

---

## 🧪 Testing

Run the full automated test suite with Node's native test runner:

```bash
npm test
```

All 35 unit and integration tests run in under 500ms with zero network dependencies!

---

## 📜 License

MIT © Cloudnairy SDK Developers
