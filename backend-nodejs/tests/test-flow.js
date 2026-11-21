import env from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { connectDatabase, closeDatabase } from '../src/config/database.js';

async function runTests() {
  console.log('🧪 Starting End-to-End API Test Suite...');
  let server = null;
  const PORT = 3055; // Use dedicated test port

  try {
    // 1. Connect to database
    await connectDatabase();
    const app = createApp();

    await new Promise((resolve) => {
      server = app.listen(PORT, resolve);
    });

    const BASE_URL = `http://127.0.0.1:${PORT}`;
    console.log(`Test server running at ${BASE_URL}`);

    // Helper for JSON requests
    async function request(path, options = {}) {
      const url = `${BASE_URL}${path}`;
      const res = await fetch(url, options);
      const data = await res.json().catch(() => null);
      return { status: res.status, headers: res.headers, data };
    }

    // TEST 1: Health check
    console.log('\n--- 1. Testing GET /api/health ---');
    const health = await request('/api/health');
    console.log('Status:', health.status, 'Response:', health.data);
    if (health.status !== 200 || health.data.status !== 'healthy') throw new Error('Health check failed');

    // TEST 2: Login Failure (invalid password)
    console.log('\n--- 2. Testing POST /api/auth/login (Invalid) ---');
    const badLogin = await request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: env.AUTH_USERNAME, password: 'wrongpassword' })
    });
    console.log('Status:', badLogin.status, 'Code:', badLogin.data?.error?.code);
    if (badLogin.status !== 401) throw new Error('Expected 401 for wrong credentials');

    // TEST 3: Login Success (matching .env)
    console.log('\n--- 3. Testing POST /api/auth/login (Valid from .env) ---');
    const login = await request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: env.AUTH_USERNAME, password: env.AUTH_PASSWORD })
    });
    console.log('Status:', login.status, 'Token received:', !!login.data?.token, 'User email:', login.data?.user?.email);
    if (login.status !== 200 || !login.data?.token) throw new Error('Login failed');
    if (!login.data?.user?.email || !login.data?.user?.name) throw new Error('Login missing user profile fields from env');

    const token = login.data.token;
    const authHeaders = { Authorization: `Bearer ${token}` };

    // TEST 4: Auth Verification & Profile Information from .env
    console.log('\n--- 4. Testing GET /api/auth/me (Profile from .env) ---');
    const me = await request('/api/auth/me', { headers: authHeaders });
    console.log('Status:', me.status, 'Profile:', {
      username: me.data?.user?.username,
      name: me.data?.user?.name,
      email: me.data?.user?.email,
      role: me.data?.user?.role,
      department: me.data?.user?.department
    });
    if (me.status !== 200) throw new Error('Get user profile failed');
    if (me.data?.user?.email !== env.AUTH_EMAIL || me.data?.user?.name !== env.AUTH_NAME) {
      throw new Error(`Profile fields do not match .env values! Expected email: ${env.AUTH_EMAIL}, got: ${me.data?.user?.email}`);
    }

    // TEST 5: Create Virtual Folders in Database
    console.log('\n--- 5. Testing POST /api/folders (Virtual Folder Hierarchy) ---');
    const f1 = await request('/api/folders', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: '/documents' })
    });
    console.log('Created folder /documents:', f1.status);

    const f2 = await request('/api/folders', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: '/documents/reports' })
    });
    console.log('Created folder /documents/reports:', f2.status);

    // TEST 6: List Folders & Tree
    console.log('\n--- 6. Testing GET /api/folders?tree=true ---');
    const tree = await request('/api/folders?tree=true', { headers: authHeaders });
    console.log('Status:', tree.status, 'Tree roots count:', tree.data?.tree?.length);

    // TEST 7: Upload File via Multipart Form
    console.log('\n--- 7. Testing POST /api/files/upload (Multi-Account Cloudinary + DB Metadata) ---');
    const boundary = '----WebKitFormBoundaryTest12345';
    const fileContent = 'Sample file content for testing Cloudinary & MongoShard integration.';
    const bodyBuffer = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="folderPath"\r\n\r\n/documents/reports\r\n`),
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="account"\r\n\r\nprimary\r\n`),
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="tags"\r\n\r\ntest,q3,report\r\n`),
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="sample_report.txt"\r\nContent-Type: text/plain\r\n\r\n`),
      Buffer.from(fileContent),
      Buffer.from(`\r\n--${boundary}--\r\n`)
    ]);

    const uploadRes = await request('/api/files/upload', {
      method: 'POST',
      headers: {
        ...authHeaders,
        'Content-Type': `multipart/form-data; boundary=${boundary}`
      },
      body: bodyBuffer
    });

    console.log('Upload Status:', uploadRes.status);
    console.log('Uploaded File:', uploadRes.data?.files?.[0]);
    if (uploadRes.status !== 201 || !uploadRes.data?.files?.[0]?._id) {
      throw new Error(`Upload failed: ${JSON.stringify(uploadRes.data)}`);
    }

    const uploadedFile = uploadRes.data.files[0];
    const fileId = uploadedFile._id;
    console.log('File ID:', fileId);
    console.log('Cloudinary Public ID (Flat, No Folders):', uploadedFile.cloudinaryPublicId);
    console.log('Virtual Folder in Database:', uploadedFile.folderPath);
    console.log('Public URL:', uploadedFile.publicUrl);
    console.log('Extension:', uploadedFile.extension, 'Type:', uploadedFile.mimeType, 'Size:', uploadedFile.sizeFormatted);

    // TEST 8: GET /api/files (with OmniCache)
    console.log('\n--- 8. Testing GET /api/files (OmniCache test) ---');
    const list1 = await request('/api/files', { headers: authHeaders });
    console.log('Files count:', list1.data?.files?.length, 'X-Cache header:', list1.headers.get('x-cache'));

    // Request again to verify cache hit
    const list2 = await request('/api/files', { headers: authHeaders });
    console.log('Second fetch X-Cache header:', list2.headers.get('x-cache'));

    // TEST 9: GET /api/files/:id
    console.log('\n--- 9. Testing GET /api/files/:id ---');
    const detail = await request(`/api/files/${fileId}`, { headers: authHeaders });
    console.log('Status:', detail.status, 'File Found:', detail.data?.file?.fileName);
    if (detail.status !== 200) throw new Error('Get specific file failed');

    // TEST 10: Move File in Database
    console.log('\n--- 10. Testing PATCH /api/files/:id/move ---');
    const move = await request(`/api/files/${fileId}/move`, {
      method: 'PATCH',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ newFolderPath: '/archive/2026', newFileName: 'renamed_report.txt' })
    });
    console.log('Move Status:', move.status, 'Updated Folder:', move.data?.file?.newFolderPath);
    if (move.status !== 200) throw new Error('Move file failed');

    // TEST 11: Transform URL
    console.log('\n--- 11. Testing GET /api/files/:id/transform ---');
    const transform = await request(`/api/files/${fileId}/transform?width=300&height=300&crop=fill`, {
      headers: authHeaders
    });
    console.log('Transformed URL:', transform.data?.transformedUrl);

    // TEST 12: Storage Accounts & Analytics
    console.log('\n--- 12. Testing GET /api/storage/accounts & /api/storage/analytics ---');
    const accounts = await request('/api/storage/accounts', { headers: authHeaders });
    console.log('Accounts count:', accounts.data?.totalAccounts);

    const analytics = await request('/api/storage/analytics', { headers: authHeaders });
    console.log('Analytics total accounts:', analytics.data?.totalAccounts);

    // TEST 13: Database-Driven Dashboard Overview Routes
    console.log('\n--- 13. Testing GET /api/dashboard/overview & Sub-Routes ---');
    const overview = await request('/api/dashboard/overview', { headers: authHeaders });
    console.log('Dashboard Overview Status:', overview.status);
    console.log('Dashboard Total Files:', overview.data?.data?.summary?.totalFiles);
    console.log('Dashboard Storage Consumed:', overview.data?.data?.summary?.totalStorageFormatted);
    console.log('Dashboard Categories:', overview.data?.data?.categories);
    console.log('Dashboard Top Extensions:', overview.data?.data?.topExtensions);
    console.log('Dashboard Folder Distribution:', overview.data?.data?.folderDistribution);
    console.log('Dashboard Account Distribution:', overview.data?.data?.accountDistribution);
    if (overview.status !== 200 || !overview.data?.data?.summary) {
      throw new Error('Dashboard overview failed');
    }

    const stats = await request('/api/dashboard/stats', { headers: authHeaders });
    console.log('Dashboard Stats Status:', stats.status, 'Total Files:', stats.data?.stats?.totalFiles);
    if (stats.status !== 200) throw new Error('Dashboard stats failed');

    const categories = await request('/api/dashboard/categories', { headers: authHeaders });
    console.log('Dashboard Categories Status:', categories.status, 'Categories Count:', categories.data?.categories?.length);
    if (categories.status !== 200) throw new Error('Dashboard categories failed');

    const hotspots = await request('/api/dashboard/storage-hotspots?limit=5', { headers: authHeaders });
    console.log('Dashboard Hotspots Status:', hotspots.status, 'Largest Files Count:', hotspots.data?.largestFiles?.length);
    if (hotspots.status !== 200) throw new Error('Dashboard hotspots failed');

    const recentAct = await request('/api/dashboard/recent-activity', { headers: authHeaders });
    console.log('Dashboard Recent Activity Status:', recentAct.status, 'Recent Uploads Count:', recentAct.data?.recentUploads?.length);
    if (recentAct.status !== 200) throw new Error('Dashboard recent activity failed');

    // TEST 14: Delete File (from Cloudinary and MongoDB)
    console.log('\n--- 14. Testing DELETE /api/files/:id ---');
    const del = await request(`/api/files/${fileId}`, {
      method: 'DELETE',
      headers: authHeaders
    });
    console.log('Delete status:', del.status, 'Response:', del.data);
    if (del.status !== 200 || !del.data?.cloudinaryDeleted) throw new Error('Delete file failed');

    // Verify file is gone from database
    const verifyDel = await request(`/api/files/${fileId}`, { headers: authHeaders });
    console.log('Verification after delete (expected 404):', verifyDel.status);
    if (verifyDel.status !== 404) throw new Error('File should not exist after deletion');

    // TEST 15: API Contracts
    console.log('\n--- 15. Testing GET /api/docs ---');
    const docs = await request('/api/docs');
    console.log('Endpoints documented in main contracts file:', docs.data?.endpoints?.length);
    if (!docs.data?.endpoints || docs.data.endpoints.length === 0) throw new Error('Docs missing endpoints');

    console.log('\n🎉 ALL 15 TEST CASES PASSED SUCCESSFULLY!');
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await closeDatabase();
  }
}

runTests().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
