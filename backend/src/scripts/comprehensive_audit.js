import 'dotenv/config';
import mongoose from 'mongoose';
import crypto from 'crypto';
import User from '../models/User.js';
import PendingRegistration from '../models/PendingRegistration.js';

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
    record('Public Website', 'Public Impact Stats (F1.5)', publicStats.status === 200 && typeof publicStats.body.data === 'object', `Stats received: Total Items = ${publicStats.body.data?.totalItems ?? 0}`);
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
    const categoriesRes = await requestJson('/catalogue/categories');
    record('Public Website', 'Resource Catalogue Categories (F1.3)', categoriesRes.status === 200 && Array.isArray(categoriesRes.body.data?.categories), `Categories: ${categoriesRes.body.data?.categories?.map(c => c.name).join(', ')}`);
  } catch (e) {
    record('Public Website', 'Resource Catalogue Categories (F1.3)', false, '', e);
  }

  try {
    const inventory = await requestJson('/hubs/inventory/all');
    record('Public Website', 'Public Resource Feed (F1.1)', inventory.status === 200 && Array.isArray(inventory.body.data?.items), `Inventory items: ${inventory.body.data?.items?.length}`);
  } catch (e) {
    record('Public Website', 'Public Resource Feed (F1.1)', false, '', e);
  }

  // ------------------------------------------------------------------
  // 2. AUTHENTICATION, SECURITY & EMAIL VERIFICATION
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

    const isRegOk = regRes.status === 201 && regRes.body.data?.requiresVerification === true;
    const isRoleSafe = regRes.body.data?.pendingRole === 'volunteer' && !regRes.body.data?.user;
    const noOtpLeak = !regRes.body.data?.verificationCodeHint && !JSON.stringify(regRes.body).includes('verificationCode');
    const isEmailNotif = regRes.body.message?.toLowerCase().includes('email');
    const noPrematureUser = !(await User.findOne({ email: testEmail }));

    record('Authentication', 'Registration & Email OTP Dispatch (Pending Only)', isRegOk && isEmailNotif && noPrematureUser, `Pending only (no User created before OTP), Notice: ${regRes.body.message}`);
    record('Security Guardrails', 'Admin Self-Assignment Blocked (A3 / F2.2)', isRoleSafe, `Enforced Pending Role: "${regRes.body.data?.pendingRole}" (Privilege escalation prevented)`);
    record('Security Guardrails', 'No OTP Hint Leak in Response (A11 / F2.4)', noOtpLeak, 'Verification code hint stripped from JSON response');
  } catch (e) {
    record('Authentication', 'Registration', false, '', e);
  }

  // Test: Duplicate Email Prevention
  try {
    const dupEmailRes = await requestJson('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Duplicate Email Tester',
        email: testEmail,
        phone: `+9198111${Math.floor(10000 + Math.random() * 90000)}`,
        password: testPass
      })
    });
    record('Security Guardrails', 'Duplicate Email Account Prevention', dupEmailRes.status === 409 && dupEmailRes.body.error?.code === 'EMAIL_EXISTS', `Status: ${dupEmailRes.status} (EMAIL_EXISTS)`);
  } catch (e) {
    record('Security Guardrails', 'Duplicate Email Account Prevention', false, '', e);
  }

  // Test: Duplicate Mobile Phone Prevention
  try {
    const dupPhoneRes = await requestJson('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Duplicate Phone Tester',
        email: `different_email_${Date.now()}@janaseva.test`,
        phone: testPhone,
        password: testPass
      })
    });
    record('Security Guardrails', 'Duplicate Mobile Phone Account Prevention', dupPhoneRes.status === 409 && dupPhoneRes.body.error?.code === 'PHONE_EXISTS', `Status: ${dupPhoneRes.status} (PHONE_EXISTS)`);
  } catch (e) {
    record('Security Guardrails', 'Duplicate Mobile Phone Account Prevention', false, '', e);
  }

  // Retrieve pending registration from DB to obtain OTP for test flow
  const pendingReg = await PendingRegistration.findOne({ email: testEmail });
  const otpCode = pendingReg?.verificationCode;

  try {
    // Test Resend OTP and Unique Code Generation
    const resendRes = await requestJson('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email: testEmail })
    });

    const pendingAfterResend = await PendingRegistration.findOne({ email: testEmail });
    const newOtpCode = pendingAfterResend?.verificationCode;
    const isUniqueOtp = newOtpCode && newOtpCode !== otpCode;

    record('Authentication', 'Resend OTP to Email & Unique Generation', resendRes.status === 200 && isUniqueOtp, `Old OTP: ****** -> New Unique OTP: ******`);

    // Verify Contact via Email OTP
    const verifyRes = await requestJson('/auth/verify-contact', {
      method: 'POST',
      body: JSON.stringify({
        email: testEmail,
        code: newOtpCode
      })
    });

    const isVerified = verifyRes.status === 200 && verifyRes.body.data?.user?.isContactVerified === true;
    record('Authentication', 'Email Verification via 6-Digit OTP', isVerified, `isContactVerified: ${verifyRes.body.data?.user?.isContactVerified}`);
  } catch (e) {
    record('Authentication', 'Email Verification', false, '', e);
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

  // Profile lookup
  try {
    const meRes = await requestJson('/auth/me', {
      headers: { Authorization: `Bearer ${volunteerToken}` }
    });
    record('Authentication', 'Authenticated Profile Fetch (F2.6)', meRes.status === 200, `User: ${meRes.body.data?.user?.name} (${meRes.body.data?.user?.email})`);
  } catch (e) {
    record('Authentication', 'Authenticated Profile Fetch', false, '', e);
  }

  // ------------------------------------------------------------------
  // 3. VOLUNTEER DASHBOARD & QR IDENTITY
  // ------------------------------------------------------------------
  try {
    const dashRes = await requestJson('/volunteers/dashboard', {
      headers: { Authorization: `Bearer ${volunteerToken}` }
    });
    record('Volunteer Portal', 'Volunteer Dashboard Analytics (F3.1 - F3.6)', dashRes.status === 200, `Metrics: Resources Contributed = ${dashRes.body.data?.metrics?.resourcesContributed ?? 0}`);
  } catch (e) {
    record('Volunteer Portal', 'Volunteer Dashboard Analytics', false, '', e);
  }

  let qrData = null;
  try {
    const qrRes = await requestJson('/auth/qr-identity', {
      headers: { Authorization: `Bearer ${volunteerToken}` }
    });
    qrData = qrRes.body.data;
    const hasSig = qrRes.status === 200 && Boolean(qrData?.qrPayload && qrData.qrPayload.startsWith('JANASEVA:VOL:'));
    record('Volunteer Portal', 'Digital Volunteer Pass & QR Generation (F2.7)', hasSig, `VolunteerId: ${qrData?.volunteerId}, Signed QR: ${qrData?.qrPayload?.substring(0, 32)}...`);
  } catch (e) {
    record('Volunteer Portal', 'QR Identity Pass', false, '', e);
  }

  // Test QR Signature Verification endpoint (HMAC verification)
  try {
    const verifyQrRes = await requestJson('/auth/verify-qr-identity', {
      method: 'POST',
      headers: { Authorization: `Bearer ${volunteerToken}` },
      body: JSON.stringify({
        qrPayload: qrData?.qrPayload
      })
    });
    const isVerified = verifyQrRes.status === 200 && (verifyQrRes.body.data?.user?.volunteerId === volunteerUser?.volunteerId || verifyQrRes.body.data?.user?.id === volunteerUser?.id);
    record('Security Guardrails', 'QR HMAC Signature Verification (A5)', isVerified, `Verified Volunteer: ${verifyQrRes.body.data?.user?.name}`);
  } catch (e) {
    record('Security Guardrails', 'QR Signature Verification', false, '', e);
  }

  // ------------------------------------------------------------------
  // 4. RESOURCE DONATION & HUB DEPOSIT FLOW
  // ------------------------------------------------------------------
  let createdDonation = null;
  const activeHubId = 'HUB-01';

  try {
    const depositRes = await requestJson(`/hubs/${activeHubId}/donate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${volunteerToken}` },
      body: JSON.stringify({
        volunteerId: volunteerUser?.volunteerId || volunteerUser?._id,
        category: 'food',
        quantity: 25,
        unit: 'portions',
        itemDescription: 'Fresh Nutritional Meal Packets',
        details: {
          isPerishable: true,
          dietaryType: 'Vegetarian',
          expiryDate: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString()
        }
      })
    });

    const isDeposited = depositRes.status === 200 || depositRes.status === 201;
    createdDonation = depositRes.body.data?.donation;
    record('Donation Flow', 'Hub Intake & Kiosk Deposit (F4.4 - F4.5)', isDeposited, `DonationId: ${createdDonation?.donationId}, Status: ${createdDonation?.status}, Batch: ${createdDonation?.batchId}`);
  } catch (e) {
    record('Donation Flow', 'Hub Intake & Deposit', false, '', e);
  }

  // ------------------------------------------------------------------
  // 5. RESOURCE DISCOVERY & RESERVATION FLOW
  // ------------------------------------------------------------------
  let targetInventoryItem = null;
  try {
    const invRes = await requestJson('/hubs/inventory/all');
    const items = invRes.body.data?.items || [];
    targetInventoryItem = items.find(i => i.qtyAvailable > 0) || items[0];
    record('Discovery Flow', 'Browse Available Inventory Items (F5.1)', invRes.status === 200 && Boolean(targetInventoryItem), `Available: "${targetInventoryItem?.itemName}" (${targetInventoryItem?.qtyAvailable} ${targetInventoryItem?.unit}) at ${targetInventoryItem?.hubId}`);
  } catch (e) {
    record('Discovery Flow', 'Browse Inventory', false, '', e);
  }

  let createdReservation = null;
  if (targetInventoryItem) {
    try {
      const reserveRes = await requestJson('/volunteers/reservations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${volunteerToken}` },
        body: JSON.stringify({
          batchId: targetInventoryItem.batchId,
          hubId: targetInventoryItem.hubId,
          quantity: 2
        })
      });

      const isReserved = reserveRes.status === 200 || reserveRes.status === 201;
      createdReservation = reserveRes.body.data?.reservation;
      record('Reservation Flow', 'Claim / Reserve Resource (F6.1 - F6.3)', isReserved, `ReservationId: ${createdReservation?.reservationId}, Pass: ${createdReservation?.collectionToken}`);
    } catch (e) {
      record('Reservation Flow', 'Reserve Resource', false, '', e);
    }
  }

  // Volunteer Reservations List
  try {
    const listRes = await requestJson('/volunteers/reservations', {
      headers: { Authorization: `Bearer ${volunteerToken}` }
    });
    record('Reservation Flow', 'Fetch Volunteer Reservations List (F6.4)', listRes.status === 200 && Array.isArray(listRes.body.data?.reservations), `Reservations count: ${listRes.body.data?.reservations?.length}`);
  } catch (e) {
    record('Reservation Flow', 'Fetch Volunteer Reservations', false, '', e);
  }

  // ------------------------------------------------------------------
  // 6. KIOSK QR SCANNING & COLLECTION HANDOFF
  // ------------------------------------------------------------------
  const reservationHub = createdReservation?.hubId || activeHubId;
  try {
    const sessionRes = await requestJson(`/hubs/${reservationHub}/collection-sessions/active/${volunteerUser?.id || volunteerUser?._id}`, {
      headers: { Authorization: `Bearer ${volunteerToken}` }
    });
    record('Kiosk & Collection', 'Active Collection Session Lookup (F8.1)', sessionRes.status === 200, `Active sessions: ${sessionRes.body.data?.reservation ? 1 : 0}`);
  } catch (e) {
    record('Kiosk & Collection', 'Collection Session Lookup', false, '', e);
  }

  if (createdReservation) {
    try {
      const confirmRes = await requestJson(`/hubs/${reservationHub}/collection-sessions/confirm`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${volunteerToken}` },
        body: JSON.stringify({
          reservationId: createdReservation.reservationId,
          collectionToken: createdReservation.collectionToken,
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
    const colRes = await requestJson('/volunteers/collections', {
      headers: { Authorization: `Bearer ${volunteerToken}` }
    });
    record('Distribution Flow', 'Track Collected Items for Distribution (F8.5)', colRes.status === 200 && Array.isArray(colRes.body.data?.items), `Eligible collected items: ${colRes.body.data?.items?.length || 0}`);
  } catch (e) {
    record('Distribution Flow', 'Track Collected Items', false, '', e);
  }

  if (createdReservation) {
    try {
      const distRes = await requestJson('/volunteers/distributions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${volunteerToken}` },
        body: JSON.stringify({
          reservationId: createdReservation.reservationId,
          quantityDistributed: 1,
          location: 'Koramangala Slum Community',
          notes: 'Delivered meal packets to residents'
        })
      });

      const isDistOk = distRes.status === 200 || distRes.status === 201;
      record('Distribution Flow', 'Log Field Distribution & Beneficiary Reach (F9.1)', isDistOk, `Beneficiaries served: 1, DistId: ${distRes.body.data?.distribution?.distributionId}`);
    } catch (e) {
      record('Distribution Flow', 'Log Field Distribution', false, '', e);
    }
  }

  // Volunteer Distributions History
  try {
    const distHistoryRes = await requestJson('/volunteers/distributions', {
      headers: { Authorization: `Bearer ${volunteerToken}` }
    });
    record('Distribution Flow', 'Field Distributions History (F9.2)', distHistoryRes.status === 200 && Array.isArray(distHistoryRes.body.data?.distributions), `Distributions count: ${distHistoryRes.body.data?.distributions?.length}`);
  } catch (e) {
    record('Distribution Flow', 'Field Distributions History', false, '', e);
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
  console.log(`AUDIT RESULTS: ${passCount} PASSED, ${failCount} FAILED out of ${results.length} total checks.`);
  console.log('========================================================\n');

  return results;
}

runAudit().catch(console.error);
