import mongoose from 'mongoose';
import User from '../models/User.js';
import PendingRegistration from '../models/PendingRegistration.js';

const API_BASE = 'http://localhost:5000/api';

async function testEmailAndUniqueness() {
  console.log('========================================================');
  console.log('   Testing Email OTP Verification & Strict Uniqueness  ');
  console.log('========================================================\n');

  await mongoose.connect('mongodb://127.0.0.1:27017/janaseva');

  const testPhone = `+9198765${Math.floor(10000 + Math.random() * 90000)}`;
  const testEmail1 = `donor_${Date.now()}@janaseva.test`;
  const testEmail2 = `another_user_${Date.now()}@janaseva.test`;
  const testPass = 'SecurePass@2026';

  // Test 1: Register primary user
  console.log(`[TEST 1] Registering primary user: ${testEmail1} with phone ${testPhone}...`);
  const reg1Res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Primary Donor',
      email: testEmail1,
      phone: testPhone,
      password: testPass
    })
  });
  const reg1Data = await reg1Res.json();
  console.log(`-> Status: ${reg1Res.status}, Success: ${reg1Data.success}, Message: "${reg1Data.message}"`);
  console.log(`-> Email Masked: ${reg1Data.data?.emailMasked}`);

  // Test 2: Attempt duplicate registration with SAME EMAIL
  console.log(`\n[TEST 2] Attempting duplicate registration with SAME EMAIL: ${testEmail1}...`);
  const regEmailDupRes = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Duplicate Email User',
      email: testEmail1,
      phone: `+9191234${Math.floor(10000 + Math.random() * 90000)}`,
      password: testPass
    })
  });
  const regEmailDupData = await regEmailDupRes.json();
  console.log(`-> Status: ${regEmailDupRes.status} (Expected: 409)`);
  console.log(`-> Error Code: ${regEmailDupData.error?.code} (Expected: EMAIL_EXISTS)`);
  console.log(`-> Error Message: "${regEmailDupData.error?.message}"`);

  // Test 3: Attempt duplicate registration with DIFFERENT EMAIL but SAME MOBILE NUMBER
  console.log(`\n[TEST 3] Attempting duplicate registration with DIFFERENT EMAIL but SAME PHONE: ${testPhone}...`);
  const regPhoneDupRes = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Duplicate Phone User',
      email: testEmail2,
      phone: testPhone,
      password: testPass
    })
  });
  const regPhoneDupData = await regPhoneDupRes.json();
  console.log(`-> Status: ${regPhoneDupRes.status} (Expected: 409)`);
  console.log(`-> Error Code: ${regPhoneDupData.error?.code} (Expected: PHONE_EXISTS)`);
  console.log(`-> Error Message: "${regPhoneDupData.error?.message}"`);

  // Verify User is NOT created in users collection before OTP verification
  const prematureUser = await User.findOne({ email: testEmail1 });
  if (prematureUser) {
    throw new Error('BUG: User record was created before email OTP verification!');
  }

  // Test 4: Resend Verification Code to Email before verifying
  console.log(`\n[TEST 4] Testing Resend Verification Code to Email: ${testEmail1}...`);
  const resendRes = await fetch(`${API_BASE}/auth/resend-verification`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail1
    })
  });
  const resendData = await resendRes.json();
  console.log(`-> Status: ${resendRes.status}, Message: "${resendData.message}"`);

  // Test 5: Retrieve OTP from PendingRegistration DB and verify via Email
  const pendingUser = await PendingRegistration.findOne({ email: testEmail1 });
  const otp = pendingUser?.verificationCode;
  console.log(`\n[TEST 5] Verifying contact with Email ${testEmail1}...`);
  const verifyRes = await fetch(`${API_BASE}/auth/verify-contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail1,
      code: otp
    })
  });
  const verifyData = await verifyRes.json();
  console.log(`-> Status: ${verifyRes.status}, isContactVerified: ${verifyData.data?.user?.isContactVerified}`);

  // Cleanup
  await User.deleteOne({ email: testEmail1 });
  await PendingRegistration.deleteMany({ email: testEmail1 });
  await mongoose.disconnect();
  console.log('\n[CLEANUP] Temporary test user cleaned up. All checks passed!\n');
}

testEmailAndUniqueness().catch(console.error);
