import os from 'node:os';
import path from 'node:path';

/**
 * Detects current runtime environment (Vercel, Render, AWS Lambda, Serverless, Container).
 * Used to tailor caching parameters, storage paths, and CDN headers automatically.
 */
export function detectEnvironment() {
  const env = process.env || {};

  const isVercel = Boolean(env.VERCEL || env.VERCEL_ENV || env.NOW_REGION);
  const isRender = Boolean(env.RENDER || env.RENDER_SERVICE_ID || env.IS_RENDER);
  const isAWSLambda = Boolean(env.AWS_LAMBDA_FUNCTION_NAME || env.LAMBDA_TASK_ROOT);
  const isNetlify = Boolean(env.NETLIFY);
  const isCloudflare = Boolean(env.CF_PAGES || env.WORKERS_ENVIRONMENT);
  const isGoogleCloud = Boolean(env.K_SERVICE || env.FUNCTION_TARGET);

  const isServerless = isVercel || isAWSLambda || isNetlify || isCloudflare || isGoogleCloud || env.SERVERLESS === 'true';

  let platform = 'node-standalone';
  if (isVercel) platform = 'vercel';
  else if (isRender) platform = 'render';
  else if (isAWSLambda) platform = 'aws-lambda';
  else if (isNetlify) platform = 'netlify';
  else if (isCloudflare) platform = 'cloudflare';
  else if (isGoogleCloud) platform = 'google-cloud';

  // Serverless environments typically allow writing to /tmp or os.tmpdir()
  const defaultCacheDir = path.join(os.tmpdir(), 'omnicache');

  return {
    platform,
    isVercel,
    isRender,
    isAWSLambda,
    isServerless,
    defaultCacheDir
  };
}
