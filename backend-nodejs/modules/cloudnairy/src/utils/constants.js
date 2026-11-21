export const API_BASE_URL = 'https://api.cloudinary.com/v1_1';
export const RES_BASE_URL = 'https://res.cloudinary.com';

export const RESOURCE_TYPES = {
  IMAGE: 'image',
  VIDEO: 'video',
  RAW: 'raw',
  AUTO: 'auto'
};

export const DELIVERY_TYPES = {
  UPLOAD: 'upload',
  PRIVATE: 'private',
  AUTHENTICATED: 'authenticated',
  FETCH: 'fetch'
};

export const DEFAULT_CHUNK_SIZE = 20 * 1024 * 1024; // 20 MB chunks for chunked upload
export const MIN_CHUNK_SIZE = 5 * 1024 * 1024;      // 5 MB min chunk size
