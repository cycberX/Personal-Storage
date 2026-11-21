import { Router } from 'express';
import { getDashboardOverview } from '../services/dashboard.service.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

// Protect all dashboard routes with Bearer authentication
router.use(authenticateToken);

// Prevent 304 Not Modified responses and disable caching for real-time dashboard telemetry
router.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');

  // Strip conditional validation request headers so Express / middleware won't send 304 Not Modified
  delete req.headers['if-none-match'];
  delete req.headers['if-modified-since'];
  next();
});

/**
 * GET /api/dashboard
 * Root dashboard route alias - returns the comprehensive dashboard overview
 */
router.get('/', async (req, res, next) => {
  try {
    const overview = await getDashboardOverview();
    return res.status(200).json({
      success: true,
      data: overview
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/dashboard/overview
 * Comprehensive dashboard overview aggregating storage metrics, counts, category breakdowns,
 * folder distributions, multi-account usage, recent uploads, and storage hotspots.
 */
router.get('/overview', async (req, res, next) => {
  try {
    const overview = await getDashboardOverview();
    return res.status(200).json({
      success: true,
      data: overview
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/dashboard/stats
 * Fast lightweight KPI counters: total files, total storage, total folders, average size.
 */
router.get('/stats', async (req, res, next) => {
  try {
    const overview = await getDashboardOverview();
    return res.status(200).json({
      success: true,
      stats: overview.summary
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/dashboard/categories
 * Storage and file count breakdown grouped by MIME category (Images, Videos, Documents, etc.)
 */
router.get('/categories', async (req, res, next) => {
  try {
    const overview = await getDashboardOverview();
    return res.status(200).json({
      success: true,
      totalFiles: overview.summary.totalFiles,
      totalStorageFormatted: overview.summary.totalStorageFormatted,
      categories: overview.categories
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/dashboard/storage-hotspots
 * Top largest files consuming storage in the database
 */
router.get('/storage-hotspots', async (req, res, next) => {
  try {
    const overview = await getDashboardOverview();
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit || '10', 10)));
    return res.status(200).json({
      success: true,
      totalStorageFormatted: overview.summary.totalStorageFormatted,
      largestFiles: overview.largestFiles.slice(0, limit)
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/dashboard/recent-activity
 * Recent upload events and daily upload activity timeline
 */
router.get('/recent-activity', async (req, res, next) => {
  try {
    const overview = await getDashboardOverview();
    return res.status(200).json({
      success: true,
      recentUploads: overview.recentUploads,
      activityTimeline: overview.activityTimeline
    });
  } catch (error) {
    next(error);
  }
});

export default router;
