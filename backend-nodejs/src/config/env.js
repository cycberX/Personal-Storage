import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from project root
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  PORT: parseInt(process.env.PORT || '8000', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',
  
  // Auth credentials & profile info from .env
  AUTH_USERNAME: process.env.AUTH_USERNAME || 'admin',
  AUTH_PASSWORD: process.env.AUTH_PASSWORD || 'adminpassword123',
  AUTH_NAME: process.env.AUTH_NAME || 'Administrator',
  AUTH_EMAIL: process.env.AUTH_EMAIL || 'admin@cloudvault.internal',
  AUTH_ROLE: process.env.AUTH_ROLE || 'Super Administrator',
  AUTH_DEPARTMENT: process.env.AUTH_DEPARTMENT || 'Engineering & Cloud Architecture',
  AUTH_AVATAR_URL: process.env.AUTH_AVATAR_URL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
  AUTH_PHONE: process.env.AUTH_PHONE || '+1 (555) 019-2834',

  JWT_SECRET: process.env.JWT_SECRET || 'default_secret_key_change_in_production',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',

  // Database
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017',
  DB_NAME: process.env.DB_NAME || 'drive_cloud_db',

  // Cloudinary Multi-Account
  CLOUDINARY_URL: process.env.CLOUDINARY_URL,
  CLOUDINARY_ACCOUNT_PRIMARY: process.env.CLOUDINARY_ACCOUNT_PRIMARY || process.env.CLOUDINARY_URL,
};

export default env;
