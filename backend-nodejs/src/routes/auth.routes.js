import { Router } from 'express';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

/**
 * Helper to build public user profile from .env
 */
function getProfileData() {
  return {
    username: env.AUTH_USERNAME,
    name: env.AUTH_NAME,
    email: env.AUTH_EMAIL,
    role: env.AUTH_ROLE,
    department: env.AUTH_DEPARTMENT,
    avatarUrl: env.AUTH_AVATAR_URL,
    phone: env.AUTH_PHONE
  };
}

/**
 * POST /api/auth/login
 * Validates credentials against AUTH_USERNAME and AUTH_PASSWORD from .env
 */
router.post('/login', (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'MISSING_CREDENTIALS',
        message: 'Username and password are required in the request body.'
      }
    });
  }

  // Exact credential match from environment variables
  if (username !== env.AUTH_USERNAME || password !== env.AUTH_PASSWORD) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid username or password.'
      }
    });
  }

  const profile = getProfileData();

  // Generate JWT token containing user identity and roles
  const token = jwt.sign(
    {
      sub: username,
      username: profile.username,
      name: profile.name,
      email: profile.email,
      role: profile.role
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );

  return res.status(200).json({
    success: true,
    message: 'Authentication successful',
    token,
    tokenType: 'Bearer',
    expiresIn: env.JWT_EXPIRES_IN,
    user: profile
  });
});

/**
 * GET /api/auth/me
 * Protected endpoint returning complete user profile loaded from .env
 */
router.get('/me', authenticateToken, (req, res) => {
  const profile = getProfileData();

  res.status(200).json({
    success: true,
    user: {
      ...profile,
      tokenInfo: {
        sub: req.user.sub || req.user.username,
        issuedAt: req.user.iat ? new Date(req.user.iat * 1000).toISOString() : null,
        expiresAt: req.user.exp ? new Date(req.user.exp * 1000).toISOString() : null
      }
    }
  });
});

export default router;
