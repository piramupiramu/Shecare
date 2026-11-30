import http from 'http';
import { spawn } from 'child_process';
import path from 'path';

function request(method: string, urlPath: string, data?: any, token?: string): Promise<{ status: number; headers: http.IncomingHttpHeaders; data: any }> {
  return new Promise((resolve, reject) => {
    const payload = data ? JSON.stringify(data) : undefined;
    const options: http.RequestOptions = {
      hostname: '127.0.0.1',
      port: 3000,
      path: urlPath,
      method,
      headers: {
        ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode || 0, headers: res.headers, data: JSON.parse(body) });
        } catch {
          resolve({ status: res.statusCode || 0, headers: res.headers, data: body });
        }
      });
    });

    req.on('error', reject);
    if (payload) {
      req.write(payload);
    }
    req.end();
  });
}

const get = (urlPath: string, token?: string) => request('GET', urlPath, undefined, token);
const post = (urlPath: string, data?: any, token?: string) => request('POST', urlPath, data, token);
const put = (urlPath: string, data?: any, token?: string) => request('PUT', urlPath, data, token);

async function runAllTests() {
  console.log('================================================================');
  console.log('🧪 SHECARE BACKEND & API SUITE VERIFICATION');
  console.log('================================================================');

  // Test 1: GET /api/health
  console.log('\n[TEST 1] Health Check Endpoint GET /api/health');
  const healthRes = await get('/api/health');
  console.log('HTTP Status:', healthRes.status);
  console.log('Response Payload:', JSON.stringify(healthRes.data, null, 2));

  if (healthRes.status !== 200) {
    throw new Error(`Health check returned status ${healthRes.status}`);
  }
  if (healthRes.data.status !== 'ok') {
    throw new Error(`Health status is ${healthRes.data.status}, expected "ok"`);
  }
  if (healthRes.data.database !== 'connected') {
    throw new Error(`Database status is ${healthRes.data.database}, expected "connected"`);
  }
  if (healthRes.data.version !== '1.0.0') {
    throw new Error(`API version is ${healthRes.data.version}, expected "1.0.0"`);
  }
  if (!healthRes.data.timestamp) {
    throw new Error('Health check response missing timestamp');
  }
  console.log('✅ TEST 1 PASSED: Health check endpoint functions according to requirements.');

  // Test 2: User Login
  console.log('\n[TEST 2] Authentication - User Login');
  const userRes = await post('/api/auth/login', {
    username: 'shecare_user',
    password: 'User@123',
    role: 'user'
  });
  console.log('Status:', userRes.status, '| Name:', userRes.data.user?.fullName, '| Role:', userRes.data.user?.role);
  if (userRes.status !== 200 || !userRes.data.token) {
    throw new Error('User login failed');
  }
  const userToken = userRes.data.token;
  console.log('✅ TEST 2 PASSED: User authentication successful.');

  // Test 3: Role Mismatch Prevention
  console.log('\n[TEST 3] Security - Role Mismatch Prevention');
  const mismatchRes = await post('/api/auth/login', {
    username: 'shecare_user',
    password: 'User@123',
    role: 'admin' // Attempting to escalate role
  });
  console.log('Status:', mismatchRes.status, '| Error:', mismatchRes.data.error);
  if (mismatchRes.status !== 403) {
    throw new Error('Role mismatch security check did not reject unauthorized role selection');
  }
  console.log('✅ TEST 3 PASSED: Role mismatch properly rejected with 403 Forbidden.');

  // Test 4: Facility Owner Login
  console.log('\n[TEST 4] Authentication - Facility Owner Login');
  const ownerRes = await post('/api/auth/login', {
    username: 'shecare_owner',
    password: 'Owner@123',
    role: 'facility_owner'
  });
  console.log('Status:', ownerRes.status, '| Name:', ownerRes.data.user?.fullName);
  if (ownerRes.status !== 200 || !ownerRes.data.token) {
    throw new Error('Owner login failed');
  }
  const ownerToken = ownerRes.data.token;
  console.log('✅ TEST 4 PASSED: Facility owner authentication successful.');

  // Test 5: Admin Login
  console.log('\n[TEST 5] Authentication - Admin Login');
  const adminRes = await post('/api/auth/login', {
    username: 'shecare_admin',
    password: 'Admin@123',
    role: 'admin'
  });
  console.log('Status:', adminRes.status, '| Name:', adminRes.data.user?.fullName);
  if (adminRes.status !== 200 || !adminRes.data.token) {
    throw new Error('Admin login failed');
  }
  const adminToken = adminRes.data.token;
  console.log('✅ TEST 5 PASSED: Admin authentication successful.');

  // Test 6: Query Facilities on User Map
  console.log('\n[TEST 6] User Map - Nearby Approved Facilities Query');
  const nearbyRes = await get('/api/facilities/nearby?lat=11.0168&lng=76.9558&radius=15');
  console.log('Approved facilities near Coimbatore:', nearbyRes.data.count);
  if (nearbyRes.status !== 200 || !Array.isArray(nearbyRes.data.facilities)) {
    throw new Error('Failed to retrieve nearby facilities');
  }
  console.log('✅ TEST 6 PASSED: Nearby facilities retrieved successfully.');

  // Test 7: Facility Owner Submits Facility
  console.log('\n[TEST 7] Owner Facility Submission');
  const newFacRes = await post(
    '/api/owner/facilities',
    {
      name: 'SheCare Automated Hygiene & Wellness Hub',
      description: 'Restroom, sanitary pad vending machine, and incinerator.',
      categoryId: 1,
      city: 'Coimbatore',
      fullAddress: 'Near Gandhipuram Bus Stand, Coimbatore 641012',
      latitude: 11.0180,
      longitude: 76.9650,
      contactNumber: '+91 98765 43210',
      operatingHours: '6:00 AM - 10:00 PM',
      services: [
        { service_id: 1, status: 'Available' },
        { service_id: 2, status: 'Available' },
        { service_id: 3, status: 'Available' }
      ]
    },
    ownerToken
  );
  console.log('Submission Status:', newFacRes.status, '| Facility ID:', newFacRes.data.facilityId, '| Approval Status:', newFacRes.data.status);
  if (newFacRes.status !== 201 || newFacRes.data.status !== 'PENDING') {
    throw new Error('Facility submission failed or was not marked PENDING');
  }
  const newFacilityId = newFacRes.data.facilityId;
  console.log('✅ TEST 7 PASSED: Facility successfully created in PENDING state.');

  // Test 8: Verify Pending Facility is NOT in Public Query
  console.log('\n[TEST 8] Public Visibility Security - Pending Facilities Hidden');
  const checkPublicRes = await get('/api/facilities/nearby?lat=11.0180&lng=76.9650&radius=5');
  const foundPending = checkPublicRes.data.facilities.some((f: any) => f.id === newFacilityId);
  console.log('Is pending facility in public results?:', foundPending);
  if (foundPending) {
    throw new Error('Pending facility unexpectedly found in public discovery');
  }
  console.log('✅ TEST 8 PASSED: Pending facility safely hidden from public users.');

  // Test 9: Admin Pending List & Approval
  console.log('\n[TEST 9] Admin Review Queue & Approval');
  const pendingQueue = await get('/api/admin/pending-facilities', adminToken);
  console.log('Pending Queue Count:', pendingQueue.data.length);
  const foundInQueue = pendingQueue.data.find((f: any) => f.id === newFacilityId);
  if (!foundInQueue) {
    throw new Error('Facility not found in admin pending queue');
  }

  const approveRes = await post(`/api/admin/facilities/${newFacilityId}/approve`, {}, adminToken);
  console.log('Approval Result:', approveRes.data.message, '| Status:', approveRes.data.status);
  if (approveRes.status !== 200 || approveRes.data.status !== 'APPROVED') {
    throw new Error('Admin approval failed');
  }
  console.log('✅ TEST 9 PASSED: Admin successfully approved the facility.');

  // Test 10: Verify Approved Facility is NOW Publicly Visible
  console.log('\n[TEST 10] Real-time Public Discovery of Approved Facility');
  const verifyApprovedRes = await get('/api/facilities/nearby?lat=11.0180&lng=76.9650&radius=5');
  const foundApproved = verifyApprovedRes.data.facilities.find((f: any) => f.id === newFacilityId);
  if (!foundApproved) {
    throw new Error('Approved facility was not returned in public nearby search');
  }
  console.log(`Discovered: "${foundApproved.name}" | Distance: ${foundApproved.distanceKm} km | Status: ${foundApproved.status}`);
  console.log('✅ TEST 10 PASSED: Approved facility immediately visible on user map.');

  // Test 11: Owner Updates Availability
  console.log('\n[TEST 11] Owner Service Availability Update');
  const availRes = await put(
    `/api/owner/facilities/${newFacilityId}/availability`,
    {
      updates: [
        { serviceId: 1, status: 'Available' },
        { serviceId: 2, status: 'Under Maintenance' },
        { serviceId: 3, status: 'Available' }
      ]
    },
    ownerToken
  );
  console.log('Update Result:', availRes.data.message);
  if (availRes.status !== 200) {
    throw new Error('Availability update failed');
  }

  const detailsRes = await get(`/api/facilities/${newFacilityId}`);
  const service2 = detailsRes.data.services.find((s: any) => s.id === 2);
  console.log(`Service #2 Updated Status: ${service2?.status}`);
  if (service2?.status !== 'Under Maintenance') {
    throw new Error('Service status was not updated to Under Maintenance');
  }
  console.log('✅ TEST 11 PASSED: Service availability update verified.');

  // Test 12: User Review Submission
  console.log('\n[TEST 12] User Facility Review Submission');
  const reviewPostRes = await post(
    `/api/facilities/${newFacilityId}/reviews`,
    {
      rating: 5,
      cleanlinessRating: 5,
      privacyRating: 5,
      comment: 'Super clean and convenient facility with sanitary pads available!'
    },
    userToken
  );
  console.log('Review Response:', reviewPostRes.data.message);
  if (reviewPostRes.status !== 201) {
    throw new Error('Review submission failed');
  }

  const updatedDetail = await get(`/api/facilities/${newFacilityId}`);
  console.log(`Review Count: ${updatedDetail.data.reviewCount} | Avg Rating: ${updatedDetail.data.avgRating}`);
  if (updatedDetail.data.reviewCount < 1) {
    throw new Error('Review count was not updated in facility details');
  }
  console.log('✅ TEST 12 PASSED: Review submitted and ratings recalculated.');

  console.log('\n================================================================');
  console.log('🎉 ALL 12 INTEGRATION TESTS PASSED WITH 100% SUCCESS!');
  console.log('================================================================\n');
}

// Run tests directly against running backend
runAllTests()
  .then(() => {
    console.log('All tests completed successfully!');
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ TEST FAILED:', err);
    process.exit(1);
  });

