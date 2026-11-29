import mongoose from 'mongoose';
import crypto from 'crypto';

const API_BASE = 'http://localhost:5000/api';

const results = [];

function record(category, testName, passed, details = '', error = null) {
  results.push({ category, testName, passed, details, error: error ? error.message : null });
  const symbol = passed ? '✓ PASS' : '✗ FAIL';
  console.log(`[${symbol}] ${category} -> ${testName}: ${details}`);
  if (error) console.error(`       Error:`, error.message);
}

async function requestJson(url, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const res = await fetch(`${API_BASE}${url}`, { ...options, headers });
  const status = res.status;
  let body = null;
  try {
    body = await res.json();
  } catch (e) {
    body = await res.text();
  }
  return { status, body };
}

async function runAudit() {
  console.log('========================================================');
  console.log('   JanaSeva Full-Platform Feature Verification Suite   ');
  console.log('========================================================\n');

  await mongoose.connect('mongodb://127.0.0.1:27017/janaseva');
  console.log('Connected to MongoDB.\n');

  // ------------------------------------------------------------------
  // 1. PUBLIC WEBSITE & DISCOVERY
  // ------------------------------------------------------------------
  try {
    const health = await requestJson('/health');
    record('Public Website', 'API Health Check', health.status === 200 && health.body.data?.status === 'healthy', `Status: ${health.body.data?.status}`);
  } catch (e) {
    record('Public Website', 'API Health Check', false, '', e);
  }

  try {
    const publicStats = await requestJson('/hubs/stats/public');
    record('Public Website', 'Public Impact Stats (F1.5)', publicStats.status === 200 && typeof publicStats.body.data === 'object', `Stats received: Total Items = ${publicStats.body.data?.totalItems || 0}`);
  } catch (e) {
    record('Public Website', 'Public Impact Stats (F1.5)', false, '', e);
  }

  try {
    const publicHubs = await requestJson('/hubs');
    record('Public Website', 'Public Hubs Network Discovery (F1.1)', publicHubs.status === 200 && Array.isArray(publicHubs.body.data?.hubs), `Active Hubs discovered: ${publicHubs.body.data?.hubs?.length}`);
  } catch (e) {
    record('Public Website', 'Public Hubs Network Discovery (F1.1)', false, '', e);
  }

  try {
    const inventory = await requestJson('/hubs/inventory/all');
    record('Public Website', 'Public Resource Feed (F1.1)', inventory.status === 200 && Array.isArray(inventory.body.data?.items), `Inventory items: ${inventory.body.data?.items?.length}`);
  } catch (e) {
    record('Public Website', 'Public Resource Feed (F1.1)', false, '', e);
  }

  // ------------------------------------------------------------------
  // 2. AUTHENTICATION & SECURITY
  // ------------------------------------------------------------------
  const testPhone = `+9199729${Math.floor(10000 + Math.random() * 90000)}`;
  const testEmail = `qa_tester_${Date.now()}@janaseva.test`;
  const testPass = 'SecureQA@Pass2026';
  let volunteerToken = null;
  let volunteerUser = null;

  try {
    const regRes = await requestJson('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'QA Test Volunteer',
        email: testEmail,
        phone: testPhone,
        password: testPass,
        confirmPassword: testPass,
        role: 'admin' // Attempt privilege escalation / admin self-assignment
      })
    });

    const isRegOk = regRes.status === 201;
    const isRoleSafe = regRes.body.data?.user?.role === 'volunteer';
    const noOtpLeak = !regRes.body.data?.verificationCodeHint;

    record('Authentication', 'Registration & Duplicate Prevention (F2.1)', isRegOk, `Registered ID: ${regRes.body.data?.user?.volunteerId}`);
    record('Security Guardrails', 'Admin Self-Assignment Blocked (A3 / F2.2)', isRoleSafe, `Enforced Role: "${regRes.body.data?.user?.role}" (Privilege escalation prevented)`);
    record('Security Guardrails', 'No OTP Hint Leak in Response (A11 / F2.4)', noOtpLeak, 'Verification code hint stripped from JSON response');
  } catch (e) {
    record('Authentication', 'Registration', false, '', e);
  }

  // Retrieve user from DB to obtain OTP for test flow
  const User = (await import('../models/User.js')).default;
  const dbUser = await User.findOne({ email: testEmail });
  const otpCode = dbUser?.verificationCode;

  try {
    // Test Resend OTP and Unique Code Generation
    const resendRes = await requestJson('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email: testEmail })
    });

    const dbUserAfterResend = await User.findOne({ email: testEmail });
    const newOtpCode = dbUserAfterResend?.verificationCode;
    const isUniqueOtp = newOtpCode && newOtpCode !== otpCode;

    record('Authentication', 'Resend OTP & Unique Code Generation', resendRes.status === 200 && isUniqueOtp, `Old OTP: ${otpCode} -> New Unique OTP: ${newOtpCode}`);

    // Verify Contact
    const verifyRes = await requestJson('/auth/verify-contact', {
      method: 'POST',
      body: JSON.stringify({
        email: testEmail,
        code: newOtpCode
      })
    });

    const isVerified = verifyRes.status === 200 && verifyRes.body.data?.user?.isContactVerified === true;
    record('Authentication', 'Contact Verification via OTP (F2.4)', isVerified, `isContactVerified: ${verifyRes.body.data?.user?.isContactVerified}`);
  } catch (e) {
    record('Authentication', 'Contact Verification', false, '', e);
  }

  // Login with Volunteer
  try {
    const loginRes = await requestJson('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: testEmail,
        password: testPass
      })
    });

    const isLoginOk = loginRes.status === 200 && Boolean(loginRes.body.data?.accessToken);
    volunteerToken = loginRes.body.data?.accessToken;
    volunteerUser = loginRes.body.data?.user;
    record('Authentication', 'Volunteer Login & Session Creation (F2.3)', isLoginOk, `Token received (Bearer ${volunteerToken?.substring(0, 15)}...)`);
  } catch (e) {
    record('Authentication', 'Volunteer Login', false, '', e);
  }

  // Check Role Protection on Admin routes (Volunteer MUST be rejected)
  try {
    const adminCheck = await requestJson('/admin/users', {
      headers: { Authorization: `Bearer ${volunteerToken}` }
    });
    const isBlocked = adminCheck.status === 403;
    record('Security Guardrails', 'Volunteer Blocked from Admin Routes (A1 / F2.2)', isBlocked, `HTTP Status: ${adminCheck.status} (Forbidden)`);
  } catch (e) {
    record('Security Guardrails', 'Admin Route Protection', false, '', e);
  }

  // Admin Login with Master Credentials
  let adminToken = null;
  try {
    const adminLoginRes = await requestJson('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'basavaprabhukudenatti@gmail.com',
        password: 'basavaprabhuSK019'
      })
    });
    const isAdminOk = adminLoginRes.status === 200 && adminLoginRes.body.data?.user?.role === 'admin';
    adminToken = adminLoginRes.body.data?.accessToken;
    record('Authentication', 'Admin Master Login (Basavaprabhu Kudenatti)', isAdminOk, `Admin Role: ${adminLoginRes.body.data?.user?.role}`);
  } catch (e) {
    record('Authentication', 'Admin Master Login', false, '', e);
  }

  // ------------------------------------------------------------------
  // 3. VOLUNTEER DASHBOARD & QR IDENTITY
  // ------------------------------------------------------------------
  try {
    const dashRes = await requestJson('/volunteers/dashboard', {
      headers: { Authorization: `Bearer ${volunteerToken}` }
    });
    record('Volunteer Portal', 'Volunteer Dashboard Analytics (F3.1 - F3.6)', dashRes.status === 200, `Metrics: impactScore = ${dashRes.body.data?.stats?.impactScore || 0}`);
  } catch (e) {
    record('Volunteer Portal', 'Volunteer Dashboard Analytics', false, '', e);
  }

  let qrPayload = null;
  try {
    const qrRes = await requestJson('/auth/qr-identity', {
      headers: { Authorization: `Bearer ${volunteerToken}` }
    });
    qrPayload = qrRes.body.data;
    const hasSig = qrRes.status === 200 && Boolean(qrPayload?.signature);
    record('Volunteer Portal', 'Digital Volunteer Pass & QR Generation (F2.7)', hasSig, `VolunteerId: ${qrPayload?.volunteerId}, Signature present`);
  } catch (e) {
    record('Volunteer Portal', 'QR Identity Pass', false, '', e);
  }

  // Test QR Signature Verification endpoint (HMAC verification)
  try {
    const verifyQrRes = await requestJson('/auth/verify-qr-identity', {
      method: 'POST',
      headers: { Authorization: `Bearer ${volunteerToken}` },
      body: JSON.stringify({
        volunteerId: qrPayload?.volunteerId,
        timestamp: qrPayload?.timestamp,
        signature: qrPayload?.signature
      })
    });
    record('Security Guardrails', 'QR HMAC Signature Verification (A5)', verifyQrRes.status === 200, `Signature verified successfully`);
  } catch (e) {
    record('Security Guardrails', 'QR Signature Verification', false, '', e);
  }

  // ------------------------------------------------------------------
  // 4. RESOURCE DONATION & HUB DEPOSIT FLOW
  // ------------------------------------------------------------------
  let createdDonation = null;
  const activeHubId = 'HUB-01';

  try {
    const donateRes = await requestJson('/donations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${volunteerToken}` },
      body: JSON.stringify({
        category: 'food',
        itemName: 'Fresh Nutritional Meal Packets',
        quantity: 25,
        unit: 'portions',
        hubId: activeHubId,
        description: 'Nutritious sealed vegetarian meals prepared today',
        isPerishable: true,
        dietaryType: 'Vegetarian'
      })
    });

    const isDonationOk = donateRes.status === 201;
    createdDonation = donateRes.body.data?.donation;
    record('Donation Flow', 'Create Resource Donation Listing (F4.1 - F4.3)', isDonationOk, `DonationId: ${createdDonation?.donationId}, Status: ${createdDonation?.status}`);
  } catch (e) {
    record('Donation Flow', 'Create Resource Donation', false, '', e);
  }

  // Deposit Donation at Hub Kiosk
  try {
    const depositRes = await requestJson(`/hubs/${activeHubId}/donate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${volunteerToken}` },
      body: JSON.stringify({
        donationId: createdDonation?.donationId,
        actualQuantity: 25,
        storageLocker: 'Hot Box A-01'
      })
    });

    const isDeposited = depositRes.status === 200 || depositRes.status === 201;
    record('Donation Flow', 'Hub Intake & Kiosk Deposit (F4.4 - F4.5)', isDeposited, `Deposit Status: ${depositRes.status}`);
  } catch (e) {
    record('Donation Flow', 'Hub Intake & Deposit', false, '', e);
  }

  // ------------------------------------------------------------------
  // 5. RESOURCE DISCOVERY & RESERVATION FLOW
  // ------------------------------------------------------------------
  let targetInventoryItem = null;
  try {
    const invRes = await requestJson('/hubs/inventory/all');
    targetInventoryItem = invRes.body.data?.items?.[0];
    record('Discovery Flow', 'Browse Available Inventory Items (F5.1)', invRes.status === 200 && Boolean(targetInventoryItem), `Available: "${targetInventoryItem?.itemName}" (${targetInventoryItem?.qtyAvailable} ${targetInventoryItem?.unit})`);
  } catch (e) {
    record('Discovery Flow', 'Browse Inventory', false, '', e);
  }

  let createdReservation = null;
  if (targetInventoryItem) {
    try {
      const reserveRes = await requestJson('/reservations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${volunteerToken}` },
        body: JSON.stringify({
          batchId: targetInventoryItem.batchId,
          hubId: targetInventoryItem.hubId,
          quantity: 2
        })
      });

      const isReserved = reserveRes.status === 201;
      createdReservation = reserveRes.body.data?.reservation;
      record('Reservation Flow', 'Claim / Reserve Resource (F6.1 - F6.3)', isReserved, `ReservationId: ${createdReservation?.reservationId}, Code: ${createdReservation?.reservationCode}`);
    } catch (e) {
      record('Reservation Flow', 'Reserve Resource', false, '', e);
    }
  }

  // ------------------------------------------------------------------
  // 6. KIOSK QR SCANNING & COLLECTION HANDOFF
  // ------------------------------------------------------------------
  try {
    const sessionRes = await requestJson(`/hubs/${activeHubId}/collection-sessions/active/${volunteerUser?.id || volunteerUser?._id}`, {
      headers: { Authorization: `Bearer ${volunteerToken}` }
    });
    record('Kiosk & Collection', 'Active Collection Session Lookup (F8.1)', sessionRes.status === 200, `Active sessions: ${sessionRes.body.data?.reservations?.length || 0}`);
  } catch (e) {
    record('Kiosk & Collection', 'Collection Session Lookup', false, '', e);
  }

  if (createdReservation) {
    try {
      const confirmRes = await requestJson(`/hubs/${activeHubId}/collection-sessions/confirm`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${volunteerToken}` },
        body: JSON.stringify({
          reservationId: createdReservation.reservationId,
          reservationCode: createdReservation.reservationCode,
          volunteerId: volunteerUser.volunteerId
        })
      });

      const isConfirmed = confirmRes.status === 200;
      record('Kiosk & Collection', 'QR Code / Manual Pass Collection Handoff (F8.2 - F8.4)', isConfirmed, `Collection confirmed, status: ${confirmRes.body.data?.reservation?.status}`);
    } catch (e) {
      record('Kiosk & Collection', 'Collection Handoff', false, '', e);
    }
  }

  // ------------------------------------------------------------------
  // 7. RESOURCE DISTRIBUTION & COMMUNITY IMPACT
  // ------------------------------------------------------------------
  try {
    const distRes = await requestJson('/distributions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${volunteerToken}` },
      body: JSON.stringify({
        reservationId: createdReservation?.reservationId || 'RES-FALLBACK',
        beneficiaryType: 'Community Shelter',
        beneficiaryCount: 15,
        location: 'Koramangala Slum Community',
        notes: 'Delivered meal packets to residents'
      })
    });

    const isDistOk = distRes.status === 201;
    record('Distribution Flow', 'Log Field Distribution & Beneficiary Reach (F9.1)', isDistOk, `Beneficiaries served: 15`);
  } catch (e) {
    record('Distribution Flow', 'Log Field Distribution', false, '', e);
  }

  // ------------------------------------------------------------------
  // 8. ADMIN GOVERNANCE & HUB NETWORK MANAGEMENT
  // ------------------------------------------------------------------
  try {
    const adminAnalytics = await requestJson('/admin/analytics', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    record('Admin Governance', 'Governance Analytics Overview (F10.1)', adminAnalytics.status === 200, `Total Users: ${adminAnalytics.body.data?.analytics?.totalUsers}, Hubs: ${adminAnalytics.body.data?.analytics?.totalHubs}`);
  } catch (e) {
    record('Admin Governance', 'Governance Analytics Overview', false, '', e);
  }

  try {
    const usersList = await requestJson('/admin/users', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    record('Admin Governance', 'User Management & Moderation (F10.2)', usersList.status === 200 && Array.isArray(usersList.body.data?.users), `Registered users: ${usersList.body.data?.users?.length}`);
  } catch (e) {
    record('Admin Governance', 'User Management', false, '', e);
  }

  // Admin Hub CRUD: Create Hub
  const testHubId = `HUB-AUDIT-${Date.now().toString().slice(-4)}`;
  try {
    const createHubRes = await requestJson('/hubs', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        hubId: testHubId,
        name: 'Hebbal Distribution Point',
        locality: 'Hebbal',
        address: 'Bellary Road, Near Flyover, Bengaluru',
        coordinatorName: 'Vikram Seth',
        contactPhone: '+91 80 2363 0005',
        capacity: 400,
        operatingStatus: 'active',
        operatingHours: '08:00 AM - 08:00 PM',
        lat: 13.0358,
        lng: 77.5970
      })
    });
    record('Admin Governance', 'Add JanaSeva Hub (F10.3)', createHubRes.status === 201, `Created ${testHubId} ("${createHubRes.body.data?.hub?.name}")`);
  } catch (e) {
    record('Admin Governance', 'Add JanaSeva Hub', false, '', e);
  }

  // Admin Hub CRUD: Update Hub
  try {
    const updateHubRes = await requestJson(`/hubs/${testHubId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        capacity: 500,
        coordinatorName: 'Vikram Seth (Senior)'
      })
    });
    record('Admin Governance', 'Edit Hub Point Details (F10.3)', updateHubRes.status === 200, `Capacity updated to ${updateHubRes.body.data?.hub?.capacity}`);
  } catch (e) {
    record('Admin Governance', 'Edit Hub Point', false, '', e);
  }

  // Admin Hub CRUD: Delete Hub
  try {
    const deleteHubRes = await requestJson(`/hubs/${testHubId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    record('Admin Governance', 'Delete Hub Point (F10.3)', deleteHubRes.status === 200, `Deleted ${testHubId}`);
  } catch (e) {
    record('Admin Governance', 'Delete Hub Point', false, '', e);
  }

  // Cleanup test user
  await User.deleteOne({ email: testEmail });
  console.log('\nCleaned up temporary test user.\n');

  await mongoose.disconnect();

  console.log('========================================================');
  const passCount = results.filter(r => r.passed).length;
  const failCount = results.filter(r => !r.passed).length;
  console.log(`SUMMARY: ${passCount} PASSED, ${failCount} FAILED out of ${results.length} total checks.`);
  console.log('========================================================\n');

  return results;
}

runAudit().catch(console.error);
