/**
 * Custom Error classes for Cloudnairy SDK
 */

export class CloudinaryError extends Error {
  /**
   * @param {string} message
   * @param {number} [statusCode=500]
   * @param {any} [details=null]
   */
  constructor(message, statusCode = 500, details = null) {
    super(message);
    this.name = 'CloudinaryError';
    this.statusCode = statusCode;
    this.details = details;
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      statusCode: this.statusCode,
      details: this.details
    };
  }
}

export class AuthenticationError extends CloudinaryError {
  constructor(message = 'Cloudinary authentication failed. Invalid token or credentials.', details = null) {
    super(message, 401, details);
    this.name = 'AuthenticationError';
  }
}

export class UploadError extends CloudinaryError {
  constructor(message, statusCode = 400, details = null) {
    super(message, statusCode, details);
    this.name = 'UploadError';
  }
}

export class NotFoundError extends CloudinaryError {
  constructor(message = 'Requested resource not found on Cloudinary', details = null) {
    super(message, 404, details);
    this.name = 'NotFoundError';
  }
}

export class RateLimitError extends CloudinaryError {
  constructor(message = 'Cloudinary API rate limit exceeded', details = null) {
    super(message, 429, details);
    this.name = 'RateLimitError';
  }
}

export class AnalyticsError extends CloudinaryError {
  constructor(message, details = null) {
    super(message, 500, details);
    this.name = 'AnalyticsError';
  }
}
