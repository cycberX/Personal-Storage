# OmniCache

> **Zero-Dependency, Zero-External-Tools Automatic Request & Response Caching Engine**  
> Built natively for **Vercel**, **Render**, and **Serverless Functions** (AWS Lambda, Google Cloud Functions).

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green.svg)](https://nodejs.org/)
[![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](#)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

---

## ⚡ Why OmniCache?

Traditional caching solutions force developers to set up and pay for external tools like **Redis**, **Memcached**, or managed cloud caches. This causes:
- ❌ **Cold-start delays & connection exhaustion** in Serverless / Vercel (TCP socket overhead).
- ❌ **Complex infrastructure** to manage, configure, and monitor.
- ❌ **Manual cache code** repeated in every route controller.

**OmniCache eliminates all external tools completely.**
- **0 external tools / databases**: No Redis, no external services, no npm dependencies.
- **1-line developer setup**: Add middleware once; requests and responses are cached automatically.
- **Native Vercel support**: Automatically configures Vercel Edge CDN headers (`Vercel-CDN-Cache-Control`, `s-maxage`, `stale-while-revalidate`) so responses are cached globally at Vercel's edge network without invoking functions.
- **Two-tier local caching**: High-speed In-Memory LRU (L1) + persistent `/tmp` file storage (L2) that survives across warm container invocations.
- **Automatic mutation invalidation**: When a `POST`, `PUT`, `PATCH`, or `DELETE` succeeds, matching `GET` caches are automatically purged.
- **Smart RFC 7232 ETags**: Automatically serves `304 Not Modified` with zero payload transfer when client cache is fresh.
- **Dogpile / Stampede protection**: Single-flight concurrent request deduplication prevents thundering herd attacks on origin databases.

---

## 🚀 Quick Start

### 1. Render & Express (Node Server)

```javascript
import express from 'express';
import { cacheMiddleware } from 'omnicache';

const app = express();

// 1 LINE SETUP: Automatically caches all GET requests & invalidates on mutations!
app.use(cacheMiddleware({ ttl: 60 }));

app.get('/api/products', async (req, res) => {
  const products = await db.products.find();
  res.json(products); // Automatically cached on first request, served instantly on next!
});

app.post('/api/products', async (req, res) => {
  await db.products.create(req.body);
  res.status(201).json({ success: true }); // Automatically purges /api/products* cache!
});

app.listen(process.env.PORT || 3000);
```

---

### 2. Vercel Serverless Functions (`api/*.js`)

```javascript
// api/users.js
import { withCache } from 'omnicache';

async function handler(req, res) {
  const users = await db.users.findMany();
  res.status(200).json(users);
}

// 1 LINE WRAPPER: Automatically adds Vercel Edge CDN headers + container cache!
export default withCache(handler, { ttl: 60, swr: 180 });
```

---

### 3. Next.js 13 / 14 / 15 App Router (`app/api/.../route.ts`)

```typescript
// app/api/products/route.ts
import { withEdgeCache } from 'omnicache';

export const GET = withEdgeCache(async (request: Request) => {
  const products = await db.products.findMany();
  return Response.json(products);
}, { ttl: 120 });

// Mutations automatically invalidate GET /api/products cache!
export const POST = withEdgeCache(async (request: Request) => {
  const body = await request.json();
  const created = await db.products.create({ data: body });
  return Response.json(created, { status: 201 });
});
```

---

## 🌐 How OmniCache Works on Vercel Without Redis

In serverless platforms like Vercel and AWS Lambda, containers are ephemeral and stateless. Here is how OmniCache delivers high-performance caching without any Redis:

```
[ Incoming Request ]
         │
         ▼
[ Vercel Edge Network (Global CDN) ] ── (Hit) ──► Instant response from nearest Edge node!
         │ (Miss)
         ▼
[ Serverless Function Container ]
         │
         ├───► [ L1: Memory LRU Cache ] ── (Hit: 0.05ms) ──► Serve
         │
         ├───► [ L2: /tmp Disk Cache ]  ── (Hit: 0.8ms)  ──► Rehydrate L1 & Serve
         │
         └───► [ Origin Handler / DB ]  ── (Compute once with Stampede Lock)
                     │
                     ▼
       Auto-Inject Headers & Store:
       - Cache-Control: public, s-maxage=60, stale-while-revalidate=180
       - Vercel-CDN-Cache-Control: max-age=60, stale-while-revalidate=180
       - ETag: W/"..."
       - X-Cache: MISS (Next: HIT)
```

1. **Global Edge CDN Tier**: OmniCache attaches RFC 7234 and RFC 9213 headers (`Vercel-CDN-Cache-Control`, `s-maxage`). Vercel's CDN automatically caches the response across global edge nodes. Subsequent requests from any user in that region are served directly from the CDN without waking up your serverless function!
2. **Container L1 Memory Tier**: High-performance LRU memory cache stored within the Node.js process memory. As long as the container stays warm, requests are served in less than `0.1ms`.
3. **Container L2 Disk Tier (`/tmp`)**: Uses the writable `/tmp` filesystem provided in Vercel and AWS Lambda (512MB–10GB) to store larger payloads without exhausting process RAM.
4. **ETag & 304 Validation**: If a client has already fetched data, OmniCache detects `If-None-Match` and responds with an empty `304 Not Modified`, saving 100% of bandwidth.

---

## 🛠 Configuration Options

Pass options to `cacheMiddleware()`, `withCache()`, or `withEdgeCache()`:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `ttl` | `number` | `60` | Time-to-live in seconds. |
| `swr` | `number` | `0` | Stale-While-Revalidate window in seconds. Serves stale response instantly while refreshing in background. |
| `driver` | `string` | `'auto'` | Storage driver: `'auto'`, `'memory'`, `'file'`, or `'tiered'`. |
| `etag` | `boolean` | `true` | Automatically calculate ETags and handle `304 Not Modified`. |
| `stampedeProtection` | `boolean` | `true` | Single-flight request deduplication to prevent thundering herds. |
| `autoInvalidateMutations` | `boolean` | `true` | Automatically purge matching GET cache when POST/PUT/DELETE succeeds. |
| `varyBy` | `string[]` | `[]` | Vary cache by request headers (e.g. `['accept-language']`). |
| `tags` | `string[] \| Function` | `undefined` | Custom tags for tag-based invalidation. |
| `respectNoCache` | `boolean` | `true` | Bypass cache when client sends `Cache-Control: no-cache`. |

---

## 🏷 Cache Invalidation Strategies

### 1. Automatic Invalidation on Mutations (Zero Config)
OmniCache inspects all incoming requests. When a non-safe HTTP method succeeds (`POST`, `PUT`, `PATCH`, `DELETE`), OmniCache automatically purges the corresponding resource cache.

- `POST /api/products` ➔ automatically purges `omnicache:GET:/api/products*`
- `DELETE /api/users/42` ➔ automatically purges `omnicache:GET:/api/users*`

### 2. Manual Pattern Invalidation
```javascript
import { cache } from 'omnicache';

// Invalidate all product queries
await cache.invalidate('omnicache:GET:/api/products*');
```

### 3. Tag-Based Invalidation
```javascript
import { cache, cacheMiddleware } from 'omnicache';

// Route with dynamic tags
app.get('/api/users/:id', cacheMiddleware({
  tags: (req) => [`user:${req.params.id}`, 'users']
}), handler);

// Invalidate specific user or entire group anywhere in your code
await cache.invalidateTags(['user:42']);
```

---

## 💻 Programmatic API

You can also use OmniCache programmatically for database queries or expensive functions:

```javascript
import { cache } from 'omnicache';

// Wrap any expensive async function with automatic caching & stampede lock
const data = await cache.wrap('analytics:weekly', async () => {
  return await db.reports.generateWeeklySummary();
}, { ttl: 300, tags: ['analytics'] });

// Inspect cache stats
console.log(cache.getStats());
// => { hits: 450, misses: 12, hitRate: "97.40%", store: "TieredStore", environment: "vercel" }
```

---

## 🧪 Testing

Run the built-in test suite (zero external test frameworks required):

```bash
npm test
```

OmniCache includes 29 automated tests verifying:
- LRU MemoryStore operations, TTL expiration, and tag invalidation.
- FileStore atomic writes and `/tmp` filesystem isolation.
- TieredStore L1/L2 synchronization and cold-start rehydration.
- KeyGenerator query string parameter normalization and tracking parameter exclusion.
- RFC 7232 ETag generation and conditional 304 handling.
- StampedeLock single-flight request deduplication.
- Express middleware request/response interception and auto-invalidation.
- Vercel Serverless Function `(req, res)` wrapper.
- Web Standard Fetch / Next.js App Router `Request` / `Response` wrapper.

---

## 📄 License

MIT
