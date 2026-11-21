/**
 * Example: Running Express on Render with OmniCache.
 *
 * Developer only needs:
 *   app.use(cacheMiddleware({ ttl: 60 }));
 *
 * Automatically:
 * - Caches all GET responses
 * - Serves 304 Not Modified when ETag matches
 * - Injects X-Cache: HIT / MISS, Age, ETag
 * - Invalidates cache when POST/PUT/DELETE mutations occur on matching routes
 */

import http from 'node:http';
import { cacheMiddleware } from '../index.js';

// Simple Express-compatible router simulation for demo purposes
// In your real app:
//   import express from 'express';
//   const app = express();
//   app.use(cacheMiddleware({ ttl: 60 }));

const middleware = cacheMiddleware({
  ttl: 60, // 60 seconds TTL
  swr: 120 // 120 seconds Stale-While-Revalidate
});

let dbCounter = 0;

const server = http.createServer((req, res) => {
  // Augment standard Node res with json() helper like Express
  res.json = (data) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(data));
  };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };

  // Run the cache middleware
  middleware(req, res, () => {
    // Route handler only executes on cache MISS
    if (req.method === 'GET' && req.url.startsWith('/api/dashboard')) {
      dbCounter++;
      return res.status(200).json({
        title: 'Production Metrics',
        dbQueriesExecuted: dbCounter,
        timestamp: new Date().toISOString()
      });
    }

    if (req.method === 'POST' && req.url.startsWith('/api/dashboard')) {
      // Mutations automatically invalidate /api/dashboard* cache!
      return res.status(201).json({ success: true, message: 'Dashboard updated' });
    }

    res.status(404).json({ error: 'Not found' });
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Render server listening on http://localhost:${PORT}`);
  console.log(`Try: curl -i http://localhost:${PORT}/api/dashboard`);
});
