import express from 'express';
import { apiCacheMiddleware } from './config/cache.js';
import authRouter from './routes/auth.routes.js';
import filesRouter from './routes/files.routes.js';
import foldersRouter from './routes/folders.routes.js';
import storageRouter from './routes/storage.routes.js';
import cacheRouter from './routes/cache.routes.js';
import dashboardRouter from './routes/dashboard.routes.js';
import docsRouter from './routes/docs.routes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  // Disable Express automatic ETag generation to prevent unexpected 304 Not Modified responses
  app.set('etag', false);

  // Basic CORS headers
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Cache-Control, Pragma');
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    next();
  });

  // Body parsers
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Request logger
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      console.log(`[HTTP] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${duration}ms)`);
    });
    next();
  });

  // OmniCache Auto-caching middleware from modules/caching
  // Automatically caches GET requests and invalidates on mutations
  app.use(apiCacheMiddleware);

  // Mount API route groups
  app.use('/api', docsRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/files', filesRouter);
  app.use('/api/folders', foldersRouter);
  app.use('/api/storage', storageRouter);
  app.use('/api/cache', cacheRouter);
  app.use('/api/dashboard', dashboardRouter);

  // Root redirect/greeting
  app.get('/', (req, res) => {
    res.redirect('/api');
  });

  // 404 & Centralized Error Handler
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
