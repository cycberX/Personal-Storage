import { Router } from 'express';
import { getCacheStats, purgeCache } from '../config/cache.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();
router.use(authenticateToken);

/**
 * GET /api/cache/stats
 * Inspect OmniCache configuration and store statistics
 */
router.get('/stats', async (req, res, next) => {
  try {
    const stats = await getCacheStats();
    return res.status(200).json({
      success: true,
      cacheEngine: 'OmniCache',
      stats
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/cache/purge
 * Manually purge cache store or specific keys
 */
router.post('/purge', async (req, res, next) => {
  try {
    const { key } = req.body || {};
    await purgeCache(key);
    return res.status(200).json({
      success: true,
      message: key ? `Cache purged for key: ${key}` : 'Entire cache purged successfully',
      purgedKey: key || null
    });
  } catch (error) {
    next(error);
  }
});

export default router;
