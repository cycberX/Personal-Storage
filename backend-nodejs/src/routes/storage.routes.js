import { Router } from 'express';
import {
  listCloudinaryAccounts,
  registerCloudinaryAccount,
  getStorageAnalytics,
  accountManager
} from '../config/cloudinary.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();
router.use(authenticateToken);

/**
 * GET /api/storage/accounts
 * List all registered Cloudinary multi-accounts and their status
 */
router.get('/accounts', (req, res) => {
  const accounts = listCloudinaryAccounts();
  res.status(200).json({
    success: true,
    defaultAccount: accountManager.getDefaultName(),
    totalAccounts: accounts.length,
    accounts
  });
});

/**
 * POST /api/storage/accounts
 * Dynamically register a new Cloudinary account or tenant
 */
router.post('/accounts', (req, res, next) => {
  try {
    const { name, configOrToken, isDefault = false, tags = [] } = req.body || {};

    if (!name || !configOrToken) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_FIELDS',
          message: 'Both "name" and "configOrToken" are required.'
        }
      });
    }

    const client = registerCloudinaryAccount(name, configOrToken, { isDefault, tags });

    return res.status(201).json({
      success: true,
      message: `Cloudinary account "${name}" registered successfully`,
      account: {
        name,
        cloudName: client.config.cloudName,
        isDefault,
        isTestMode: client.config.isTestMode,
        tags
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/storage/analytics
 * Retrieve cross-account aggregate analytics and usage metrics
 */
router.get('/analytics', async (req, res, next) => {
  try {
    const analytics = await getStorageAnalytics();
    return res.status(200).json({
      success: true,
      ...analytics
    });
  } catch (error) {
    next(error);
  }
});

export default router;
