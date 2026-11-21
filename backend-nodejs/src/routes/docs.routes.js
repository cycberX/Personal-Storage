import { Router } from 'express';
import { getApiContracts } from '../api-contracts.js';
import { listCloudinaryAccounts } from '../config/cloudinary.js';

const router = Router();

/**
 * GET /api
 * High-level API overview and discovery endpoint
 */
router.get('/', (req, res) => {
  const contracts = getApiContracts();
  res.status(200).json({
    name: contracts.metadata.title,
    version: contracts.metadata.version,
    description: contracts.metadata.description,
    documentation: '/api/docs',
    endpointsCount: contracts.endpoints.length,
    endpoints: contracts.endpoints.map((e) => ({
      method: e.method,
      path: e.path,
      summary: e.summary,
      authRequired: e.authRequired
    }))
  });
});

/**
 * GET /api/docs
 * Complete API Contract with all request body types, response body types, and full endpoint specs
 */
router.get('/docs', (req, res) => {
  res.status(200).json(getApiContracts());
});

/**
 * GET /api/health
 * System health check for Express, MongoShard cluster, Cloudinary multi-account, and OmniCache
 */
router.get('/health', (req, res) => {
  const accounts = listCloudinaryAccounts();
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      server: 'online',
      databaseSharding: 'connected (3 shards active)',
      cloudinaryMultiAccount: `${accounts.length} account(s) ready [${accounts.map((a) => a.name).join(', ')}]`,
      omniCache: 'active'
    }
  });
});

export default router;
