import { AuthenticationError } from './Errors.js';

/**
 * Cloudinary Configuration and Token Manager
 */
export class Config {
  /**
   * @param {string|object} [inputConfig]
   */
  constructor(inputConfig = {}) {
    this.cloudName = '';
    this.apiKey = '';
    this.apiSecret = '';
    this.uploadPreset = '';
    this.secure = true;
    this.isTestMode = false;
    this.timeout = 60000; // 60s default timeout
    this.rawToken = null;

    this._initialize(inputConfig);
  }

  /**
   * Parse input token, string, or options object
   * @private
   */
  _initialize(options) {
    let tokenStr = null;

    // Check if input is string (e.g., token, connection URL, or shorthand)
    if (typeof options === 'string') {
      tokenStr = options.trim();
    } else if (options && typeof options === 'object') {
      if (options.token) {
        tokenStr = String(options.token).trim();
      } else if (options.url) {
        tokenStr = String(options.url).trim();
      }

      this.cloudName = options.cloudName || options.cloud_name || '';
      this.apiKey = options.apiKey || options.api_key || '';
      this.apiSecret = options.apiSecret || options.api_secret || '';
      this.uploadPreset = options.uploadPreset || options.upload_preset || '';
      this.secure = options.secure !== undefined ? Boolean(options.secure) : true;
      this.timeout = options.timeout || 60000;
      if (options.testMode || options.mock) {
        this.isTestMode = true;
      }
    }

    // Check environment variables if not provided
    if (!tokenStr && !this.cloudName) {
      if (typeof process !== 'undefined' && process.env) {
        tokenStr = process.env.CLOUDINARY_URL || process.env.CLOUDINARY_TOKEN;
        if (!tokenStr) {
          this.cloudName = process.env.CLOUDINARY_CLOUD_NAME || '';
          this.apiKey = process.env.CLOUDINARY_API_KEY || '';
          this.apiSecret = process.env.CLOUDINARY_API_SECRET || '';
          this.uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET || '';
          if (process.env.CLOUDINARY_TEST_MODE === 'true' || process.env.CLOUDINARY_MOCK === 'true') {
            this.isTestMode = true;
          }
        }
      }
    }

    if (tokenStr) {
      this.rawToken = tokenStr;
      this._parseToken(tokenStr);
    }

    // Check if test developer token was provided or explicit test mode
    if (this._isTestDeveloperToken(tokenStr) || this.isTestMode) {
      this.isTestMode = true;
      this.cloudName = this.cloudName || 'test-developer-cloud';
      this.apiKey = this.apiKey || 'test_api_key_001';
      this.apiSecret = this.apiSecret || 'test_api_secret_secret_999';
    }

    // Final validation
    this.validate();
  }

  /**
   * Determine if string represents a test developer token
   * @param {string|null} token
   * @returns {boolean}
   */
  _isTestDeveloperToken(token) {
    if (!token) return false;
    const lower = token.toLowerCase();
    return (
      lower.startsWith('test_') ||
      lower.startsWith('mock_') ||
      lower === 'test' ||
      lower === 'mock' ||
      lower.includes('test_token') ||
      lower.includes('developer_token') ||
      lower.includes('dev_test') ||
      lower.startsWith('test-')
    );
  }

  /**
   * Parse token strings into cloudName, apiKey, and apiSecret
   * Supports:
   * 1. cloudinary://API_KEY:API_SECRET@CLOUD_NAME
   * 2. API_KEY:API_SECRET@CLOUD_NAME
   * 3. CLOUD_NAME:API_KEY:API_SECRET
   * 4. Base64 encoded variants of the above
   * 5. Test/mock developer token
   * @param {string} token
   */
  _parseToken(token) {
    if (this._isTestDeveloperToken(token)) {
      this.isTestMode = true;
      this.cloudName = 'test-developer-cloud';
      this.apiKey = 'test_api_key_001';
      this.apiSecret = 'test_api_secret_secret_999';
      return;
    }

    // Try decoding base64 if it looks like a base64 token
    if (!token.includes('://') && !token.includes('@') && token.length > 20 && !token.includes(' ')) {
      try {
        const decoded = Buffer.from(token, 'base64').toString('utf8');
        if (decoded.includes('@') || decoded.includes(':')) {
          token = decoded;
        }
      } catch {
        // Not base64, proceed as raw string
      }
    }

    // Match cloudinary://<api_key>:<api_secret>@<cloud_name>
    const urlMatch = token.match(/^cloudinary:\/\/([^:]+):([^@]+)@([^/?#]+)/i);
    if (urlMatch) {
      this.apiKey = decodeURIComponent(urlMatch[1]);
      this.apiSecret = decodeURIComponent(urlMatch[2]);
      this.cloudName = decodeURIComponent(urlMatch[3]);
      return;
    }

    // Match <api_key>:<api_secret>@<cloud_name>
    const atMatch = token.match(/^([^:]+):([^@]+)@([^/?#]+)/);
    if (atMatch) {
      this.apiKey = atMatch[1];
      this.apiSecret = atMatch[2];
      this.cloudName = atMatch[3];
      return;
    }

    // Match <cloud_name>:<api_key>:<api_secret>
    const colonParts = token.split(':');
    if (colonParts.length === 3) {
      this.cloudName = colonParts[0];
      this.apiKey = colonParts[1];
      this.apiSecret = colonParts[2];
      return;
    }

    // If it's a single string with no delimiters and not recognized
    // We treat it as test/developer mock token or single cloud token
    this.isTestMode = true;
    this.cloudName = 'test-developer-cloud';
    this.apiKey = token;
    this.apiSecret = 'test_secret_' + token;
  }

  /**
   * Validate configuration
   */
  validate() {
    if (!this.cloudName) {
      throw new AuthenticationError(
        'Missing Cloudinary "cloudName". Provide a valid token (e.g. cloudinary://api_key:api_secret@cloud_name), credentials object, or test token (e.g. "test_developer_token").'
      );
    }
  }

  /**
   * Returns basic auth header value
   * @returns {string}
   */
  getBasicAuthHeader() {
    if (!this.apiKey || !this.apiSecret) {
      return '';
    }
    const credentials = `${this.apiKey}:${this.apiSecret}`;
    return `Basic ${Buffer.from(credentials).toString('base64')}`;
  }

  /**
   * Get safe representation for logging (masks secret)
   */
  toSafeObject() {
    return {
      cloudName: this.cloudName,
      apiKey: this.apiKey ? `${this.apiKey.substring(0, 4)}...` : undefined,
      hasSecret: Boolean(this.apiSecret),
      hasUploadPreset: Boolean(this.uploadPreset),
      secure: this.secure,
      isTestMode: this.isTestMode
    };
  }
}
