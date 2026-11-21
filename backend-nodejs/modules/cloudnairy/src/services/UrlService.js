import { RES_BASE_URL } from '../utils/constants.js';

/**
 * Service to generate optimized Cloudinary delivery URLs and transformations
 */
export class UrlService {
  /**
   * @param {import('../core/Config.js').Config} config
   */
  constructor(config) {
    this.config = config;
  }

  /**
   * Generate an optimized delivery URL for an asset
   *
   * @param {string} publicId - The public ID of the resource
   * @param {object} [options={}] - Transformation and delivery options
   * @param {'image'|'video'|'raw'} [options.resourceType='image']
   * @param {'upload'|'private'|'authenticated'|'fetch'} [options.type='upload']
   * @param {string} [options.format] - Output format (e.g. 'webp', 'avif', 'jpg', 'png')
   * @param {number|string} [options.width] - Width (e.g. 500, '500')
   * @param {number|string} [options.height] - Height (e.g. 300, '300')
   * @param {'fill'|'scale'|'fit'|'limit'|'mfit'|'pad'|'lpad'|'thumb'|'crop'} [options.crop] - Crop mode
   * @param {'auto'|'face'|'faces'|'center'|'north'|'south'|'east'|'west'} [options.gravity] - Gravity focus
   * @param {number|string} [options.quality='auto'] - Quality level or 'auto'
   * @param {boolean|string} [options.autoFormat=true] - Auto select best format ('f_auto')
   * @param {string|number} [options.dpr] - Device pixel ratio (e.g. 'auto', 2.0)
   * @param {string|number} [options.radius] - Corner radius or 'max' for circular
   * @param {string} [options.effect] - Effect (e.g. 'blur:200', 'grayscale', 'sharpen')
   * @param {number} [options.version] - Asset version
   * @param {string|string[]} [options.rawTransformation] - Raw transformation string(s)
   * @param {boolean} [options.secure=true] - HTTPS delivery
   * @returns {string} Fully qualified Cloudinary URL
   */
  generateUrl(publicId, options = {}) {
    if (!publicId) {
      throw new Error('publicId is required to generate Cloudinary URL');
    }

    const secure = options.secure !== undefined ? options.secure : this.config.secure;
    const protocol = secure ? 'https://' : 'http://';
    const domain = RES_BASE_URL.replace(/^https?:\/\//, '');

    const resourceType = options.resourceType || 'image';
    const deliveryType = options.type || 'upload';

    // Build transformation string
    const transformations = this.buildTransformationString(options);

    // Version
    const versionPart = options.version ? `v${options.version}/` : '';

    // Strip leading slash from publicId
    let cleanId = publicId.replace(/^\//, '');

    // Format extension handling
    if (options.format) {
      // Remove any existing extension
      cleanId = cleanId.replace(/\.[^/.]+$/, '');
      cleanId = `${cleanId}.${options.format}`;
    }

    const transformPart = transformations ? `${transformations}/` : '';

    return `${protocol}${domain}/${this.config.cloudName}/${resourceType}/${deliveryType}/${transformPart}${versionPart}${cleanId}`;
  }

  /**
   * Build comma-separated transformation string from parameters
   * @param {object} options
   * @returns {string}
   */
  buildTransformationString(options = {}) {
    const parts = [];

    // Auto format & quality optimization presets
    if (options.autoFormat !== false && !options.format) {
      parts.push('f_auto');
    }
    if (options.quality !== undefined) {
      parts.push(`q_${options.quality}`);
    } else if (options.quality !== false && options.autoFormat !== false) {
      parts.push('q_auto');
    }

    if (options.width) parts.push(`w_${options.width}`);
    if (options.height) parts.push(`h_${options.height}`);
    if (options.crop) parts.push(`c_${options.crop}`);
    if (options.gravity) parts.push(`g_${options.gravity}`);
    if (options.dpr) parts.push(`dpr_${options.dpr}`);
    if (options.aspectRatio) parts.push(`ar_${options.aspectRatio}`);
    if (options.radius) parts.push(`r_${options.radius}`);
    if (options.effect) parts.push(`e_${options.effect}`);
    if (options.opacity) parts.push(`o_${options.opacity}`);
    if (options.angle) parts.push(`a_${options.angle}`);
    if (options.color) parts.push(`co_${options.color}`);
    if (options.background) parts.push(`b_${options.background}`);

    if (options.rawTransformation) {
      if (Array.isArray(options.rawTransformation)) {
        parts.push(...options.rawTransformation);
      } else {
        parts.push(options.rawTransformation);
      }
    }

    return parts.join(',');
  }

  /**
   * Create optimized thumbnail URL
   * @param {string} publicId
   * @param {number} [size=150]
   * @returns {string}
   */
  thumbnail(publicId, size = 150) {
    return this.generateUrl(publicId, {
      width: size,
      height: size,
      crop: 'thumb',
      gravity: 'auto',
      autoFormat: true,
      quality: 'auto'
    });
  }

  /**
   * Create responsive avatar URL (circular face crop)
   * @param {string} publicId
   * @param {number} [size=200]
   * @returns {string}
   */
  avatar(publicId, size = 200) {
    return this.generateUrl(publicId, {
      width: size,
      height: size,
      crop: 'thumb',
      gravity: 'face',
      radius: 'max',
      autoFormat: true,
      quality: 'auto'
    });
  }
}
