import http from 'http';
import { spawn } from 'child_process';
import path from 'path';

function post(urlPath: string, data: any, token?: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(data);
    const options: http.RequestOptions = {
      hostname: '127.0.0.1',
      port: 3000,
      path: urlPath,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

function get(urlPath: string, token?: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const options: http.RequestOptions = {
      hostname: '127.0.0.1',
      port: 3000,
      path: urlPath,
      method: 'GET',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function put(urlPath: string, data: any, token?: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(data);
    const options: http.RequestOptions = {
      hostname: '127.0.0.1',
      port: 3000,
      path: urlPath,
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function runTests() {
  console.log('--- 🧪 STARTING COMPLETE SHECARE INTEGRATION TESTS ---');

  // 1. Test User Login
  console.log('\n[1] Testing User Login...');
  const userLogin = await post('/api/auth/login', {
    username: 'shecare_user',
    password: 'User@123',
    role: 'user'
  });
  console.log('User Login Status:', userLogin.status, '| User:', userLogin.data.user?.fullName);
  if (userLogin.status !== 200) throw new Error('User login failed');
  const userToken = userLogin.data.token;

  // 2. Test Role Mismatch
  console.log('\n[2] Testing Role Mismatch Prevention...');
  const mismatch = await post('/api/auth/login', {
    username: 'shecare_user',
    password: 'User@123',
    role: 'admin' // Mismatched role
  });
  console.log('Role Mismatch Status:', mismatch.status, '| Error:', mismatch.data.error);
  if (mismatch.status !== 403) throw new Error('Role mismatch security check failed');

  // 3. Test Facility Owner Login
  console.log('\n[3] Testing Facility Owner Login...');
  const ownerLogin = await post('/api/auth/login', {
    username: 'shecare_owner',
    password: 'Owner@123',
    role: 'facility_owner'
  });
  console.log('Owner Login Status:', ownerLogin.status, '| Owner:', ownerLogin.data.user?.fullName);
  if (ownerLogin.status !== 200) throw new Error('Owner login failed');
  const ownerToken = ownerLogin.data.token;

  // 4. Test Admin Login
  console.log('\n[4] Testing Admin Login...');
  const adminLogin = await post('/api/auth/login', {
    username: 'shecare_admin',
    password: 'Admin@123',
    role: 'admin'
  });
  console.log('Admin Login Status:', adminLogin.status, '| Admin:', adminLogin.data.user?.fullName);
  if (adminLogin.status !== 200) throw new Error('Admin login failed');
  const adminToken = adminLogin.data.token;

  // 5. Query Initial Public Facilities in Coimbatore
  console.log('\n[5] Querying Initial Public Facilities in Coimbatore (10 km)...');
  const initFacilities = await get('/api/facilities/nearby?lat=11.0168&lng=76.9558&radius=10');
  console.log('Initial Nearby Count in Coimbatore:', initFacilities.data.count);
  const initialNames = initFacilities.data.facilities.map((f: any) => f.name);
  console.log('Initial Facilities:', initialNames);

  // 6. Owner Adds New Facility in Coimbatore
  console.log('\n[6] Owner Submitting New Facility in Coimbatore...');
  const newFacilityName = 'SheCare New Women Care Center - Race Course';
  const newFacilityRes = await post(
    '/api/owner/facilities',
    {
      name: newFacilityName,
      description: 'Newly constructed clean women restroom and pad vending kiosk with incinerator.',
      categoryId: 1,
      city: 'Coimbatore',
      fullAddress: 'Race Course Promenade, Near Thomas Park, Coimbatore 641018',
      latitude: 11.0025,
      longitude: 76.9745,
      contactNumber: '+91 94432 99887',
      operatingHours: '24/7',
      services: [
        { service_id: 1, status: 'Available' },
        { service_id: 2, status: 'Available' },
        { service_id: 3, status: 'Available' },
        { service_id: 4, status: 'Available' },
        { service_id: 5, status: 'Available' }
      ]
    },
    ownerToken
  );
  console.log('Submission Status:', newFacilityRes.status, '| Facility ID:', newFacilityRes.data.facilityId, '| Initial Status:', newFacilityRes.data.status);
  const newFacilityId = newFacilityRes.data.facilityId;
  if (newFacilityRes.data.status !== 'PENDING') throw new Error('New facility did not default to PENDING');

  // 7. Verify Unapproved Facility Is NOT in Public Map Discovery
  console.log('\n[7] Verifying Pending Facility Is Hidden from Public Users...');
  const verifyPublicHidden = await get('/api/facilities/nearby?lat=11.0168&lng=76.9558&radius=10');
  const foundWhilePending = verifyPublicHidden.data.facilities.some((f: any) => f.id === newFacilityId);
  console.log('Is pending facility in public search?:', foundWhilePending);
  if (foundWhilePending) throw new Error('Security flaw: Pending facility was visible to public!');

  // 8. Admin Reviews Pending Facilities List
  console.log('\n[8] Admin Inspecting Pending Submissions...');
  const pendingList = await get('/api/admin/pending-facilities', adminToken);
  console.log('Pending Submissions Count:', pendingList.data.length);
  const targetSubmission = pendingList.data.find((f: any) => f.id === newFacilityId);
  console.log('Found Pending Submission in Admin Queue:', targetSubmission ? targetSubmission.name : 'NO');
  if (!targetSubmission) throw new Error('Pending submission not found in admin queue');

  // 9. Admin Approves the Facility
  console.log('\n[9] Admin Approving Facility...');
  const approveRes = await post(`/api/admin/facilities/${newFacilityId}/approve`, {}, adminToken);
  console.log('Approval Result:', approveRes.data.message, '| Status:', approveRes.data.status);
  if (approveRes.data.status !== 'APPROVED') throw new Error('Facility approval failed');

  // 10. Public Map Immediate Dynamic Synchronization Check
  console.log('\n[10] Public User Refreshing Map to Verify Instant Synchronization...');
  const syncFacilities = await get('/api/facilities/nearby?lat=11.0168&lng=76.9558&radius=10');
  const approvedFacilityInPublic = syncFacilities.data.facilities.find((f: any) => f.id === newFacilityId);
  console.log('Approved Facility Found on Public Map:', approvedFacilityInPublic ? 'YES!' : 'NO');
  if (!approvedFacilityInPublic) throw new Error('Synchronization failed: Approved facility not found on public map');
  console.log(`Facility: "${approvedFacilityInPublic.name}" | Distance: ${approvedFacilityInPublic.distanceKm} km | Status: ${approvedFacilityInPublic.status}`);

  // 11. Owner Updates Service Availability
  console.log('\n[11] Facility Owner Updating Daily Availability...');
  const updateRes = await put(
    `/api/owner/facilities/${newFacilityId}/availability`,
    {
      updates: [
        { serviceId: 1, status: 'Available' },
        { serviceId: 2, status: 'Under Maintenance' }, // Changed
        { serviceId: 3, status: 'Available' }
      ]
    },
    ownerToken
  );
  console.log('Availability Update Response:', updateRes.data.message);

  // 12. Verify Live Availability Changed on Public Details Endpoint
  console.log('\n[12] Verifying Real-Time Availability on Public Facility Detail...');
  const detailRes = await get(`/api/facilities/${newFacilityId}`);
  const padService = detailRes.data.services.find((s: any) => s.id === 2);
  console.log(`Service "Menstrual Products" Status: ${padService.status} (Expected: Under Maintenance)`);
  if (padService.status !== 'Under Maintenance') throw new Error('Live availability update failed');

  // 13. Public User Posts Review
  console.log('\n[13] User Submitting Authentic Review...');
  const reviewRes = await post(
    `/api/facilities/${newFacilityId}/reviews`,
    {
      rating: 5,
      cleanlinessRating: 5,
      privacyRating: 5,
      comment: 'Very clean facility with automated door locks and well-maintained hygiene station.'
    },
    userToken
  );
  console.log('Review Response:', reviewRes.data.message);

  const updatedDetail = await get(`/api/facilities/${newFacilityId}`);
  console.log('Updated Review Count:', updatedDetail.data.reviewCount, '| Avg Rating:', updatedDetail.data.avgRating);
  if (updatedDetail.data.reviewCount !== 1) throw new Error('Review posting verification failed');

  console.log('\n======================================================');
  console.log('🎉 ALL INTEGRATION AND WORKFLOW TESTS PASSED PERFECTLY!');
  console.log('======================================================\n');
}

// Start backend server, run tests, and shut down cleanly
const backendProcess = spawn(process.execPath, [path.join(__dirname, 'index.js')], {
  cwd: path.join(__dirname, '..'),
  stdio: 'inherit'
});

setTimeout(async () => {
  try {
    await runTests();
    backendProcess.kill();
    process.exit(0);
  } catch (err) {
    console.error('❌ TEST FAILED:', err);
    backendProcess.kill();
    process.exit(1);
  }
}, 2500);
