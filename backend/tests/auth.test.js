import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';

const capturedOtpByEmail = new Map();
vi.mock('../src/services/emailService.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    sendVerificationEmail: async (toEmail, code, recipientName) => {
      capturedOtpByEmail.set(String(toEmail).toLowerCase(), code);
      return actual.sendVerificationEmail(toEmail, code, recipientName);
    }
  };
});

import app from '../src/app.js';
import connectDB, { disconnectDB } from '../src/config/db.js';

describe('Auth & Identity Endpoints', () => {
  beforeAll(async () => {
    await connectDB();
  });

  afterAll(async () => {
    await disconnectDB();
  });

  it('GET /api/health should return 200 and healthy status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('healthy');
  });

  it('POST /api/auth/login with valid admin credentials should return accessToken and user object', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@janaseva.org',
        password: 'AdminPassword@123'
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.user.role).toBe('admin');
  });

  it('POST /api/auth/login with valid volunteer credentials should return accessToken', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'volunteer@janaseva.org',
        password: 'Volunteer@123'
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.user.role).toBe('volunteer');
    expect(res.body.data.user.volunteerId).toBe('VOL-1001');
  });

  it('POST /api/auth/login with wrong password should return 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'volunteer@janaseva.org',
        password: 'WrongPassword'
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/auth/me should return authenticated user details', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'volunteer@janaseva.org',
        password: 'Volunteer@123'
      });

    const token = loginRes.body.data.accessToken;

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.success).toBe(true);
    expect(meRes.body.data.user.email).toBe('volunteer@janaseva.org');
  });

  it('POST /api/auth/register and verify contact workflow', async () => {
    const testEmail = `test.volunteer.${Date.now()}@example.com`;
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test Volunteer',
        email: testEmail,
        password: 'TestPassword@123',
        phone: '+91 99999 88888'
      });

    expect(regRes.status).toBe(201);
    expect(regRes.body.success).toBe(true);
    expect(regRes.body.data.requiresVerification).toBe(true);
    expect(regRes.body.data.otpExpiryMinutes).toBe(5);
    expect(regRes.body.data.verificationCodeHint).toBeUndefined();

    const code = capturedOtpByEmail.get(testEmail.toLowerCase());
    expect(code).toMatch(/^\d{6}$/);

    const verifyRes = await request(app)
      .post('/api/auth/verify-contact')
      .send({
        email: testEmail,
        code
      });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.success).toBe(true);
    expect(verifyRes.body.data.user.isContactVerified).toBe(true);
    expect(verifyRes.body.data.accessToken).toBeDefined();
  });

  it('POST /api/auth/verify-qr-identity should identify volunteer by volunteerId or QR payload', async () => {
    const res = await request(app)
      .post('/api/auth/verify-qr-identity')
      .send({
        qrPayload: 'VOL-1001'
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.volunteerId).toBe('VOL-1001');
    expect(res.body.data.user.name).toBe('Aarav Sharma');
  });
});

