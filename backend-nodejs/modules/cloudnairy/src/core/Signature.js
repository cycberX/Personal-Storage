import crypto from 'node:crypto';

/**
 * Cloudinary Signature Generator and Verifier
 */
export class Signature {
  /**
   * Generate SHA-1 or SHA-256 signature for Cloudinary API
   *
   * @param {Record<string, any>} params - Parameters to sign
   * @param {string} apiSecret - Cloudinary API Secret
   * @param {'sha1'|'sha256'} [algorithm='sha1']
   * @returns {string} Hex signature
   */
  static sign(params, apiSecret, algorithm = 'sha1') {
    if (!apiSecret) {
      throw new Error('API Secret is required to generate Cloudinary signature');
    }

    // Parameters to exclude from signature calculation according to Cloudinary spec
    const excluded = new Set([
      'file',
      'cloud_name',
      'resource_type',
      'api_key',
      'signature',
      'upload_preset'
    ]);

    // Filter, serialize, and sort alphabetically
    const keys = Object.keys(params)
      .filter((k) => !excluded.has(k) && params[k] !== undefined && params[k] !== null && params[k] !== '')
      .sort();

    const serializedParams = keys
      .map((k) => {
        let val = params[k];
        if (Array.isArray(val)) {
          val = val.join(',');
        } else if (typeof val === 'object') {
          val = JSON.stringify(val);
        }
        return `${k}=${val}`;
      })
      .join('&');

    const toSign = `${serializedParams}${apiSecret}`;

    return crypto
      .createHash(algorithm)
      .update(toSign, 'utf8')
      .digest('hex');
  }

  /**
   * Verify signature matches expected parameters
   * @param {Record<string, any>} params
   * @param {string} signature
   * @param {string} apiSecret
   * @param {'sha1'|'sha256'} [algorithm='sha1']
   * @returns {boolean}
   */
  static verify(params, signature, apiSecret, algorithm = 'sha1') {
    if (!signature) return false;
    const expected = Signature.sign(params, apiSecret, algorithm);
    return crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'));
  }
}
