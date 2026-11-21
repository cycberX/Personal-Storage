import { CloudinaryClient } from '../index.js';

async function main() {
  console.log('--- Cloudnairy SDK: Quickstart ---');

  // 1. Initialize client with a token (or connection string, or test token)
  const client = new CloudinaryClient('test_developer_token');
  console.log(`Connected to: ${client.config.cloudName} (Test Mode: ${client.config.isTestMode})\n`);

  // 2. Upload an image
  console.log('1. Uploading image buffer...');
  const sampleBuffer = Buffer.from('Fake image data representation for quickstart');
  const uploadResult = await client.upload(sampleBuffer, {
    public_id: 'quickstart-logo',
    folder: 'brand',
    tags: ['logo', 'quickstart']
  });

  console.log('Upload Success:');
  console.log(` - Public ID:  ${uploadResult.public_id}`);
  console.log(` - Size:       ${uploadResult.bytes} bytes`);
  console.log(` - Secure URL: ${uploadResult.secure_url}\n`);

  // 3. Generate transformed delivery URLs
  console.log('2. Generating Optimized Transformation URLs...');
  const optimizedUrl = client.url(uploadResult.public_id, {
    width: 600,
    height: 400,
    crop: 'fill',
    gravity: 'auto',
    autoFormat: true,
    quality: 'auto'
  });
  console.log(` - Auto-Format + Auto-Quality URL: ${optimizedUrl}`);

  const avatarUrl = client.urls.avatar(uploadResult.public_id, 120);
  console.log(` - Circular Avatar URL:             ${avatarUrl}\n`);

  // 4. Retrieve asset details
  console.log('3. Fetching Asset Metadata...');
  const asset = await client.get(uploadResult.public_id);
  console.log(` - Created At: ${asset.created_at}`);
  console.log(` - Format:     ${asset.format}`);
  console.log(` - Tags:       ${asset.tags.join(', ')}\n`);

  // 5. Run Size Analytics
  console.log('4. Analyzing Asset Size & Storage...');
  const sizeAnalysis = await client.analytics.getAssetSizeAnalysis(uploadResult.public_id);
  console.log(` - Formatted Size: ${sizeAnalysis.size.formatted}`);
  console.log(` - Recommendation: ${sizeAnalysis.optimization.recommendation}`);
}

main().catch(console.error);
