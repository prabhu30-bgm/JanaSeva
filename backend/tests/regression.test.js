import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Hub from '../src/models/Hub.js';
import Inventory from '../src/models/Inventory.js';
import Reservation from '../src/models/Reservation.js';
import Donation from '../src/models/Donation.js';
import { generateQrIdentityPayload } from '../src/utils/tokens.js';

describe('Phase-1 Security, Inventory & Feature Regression Tests', () => {
  let adminToken = null;
  let volunteerToken = null;
  let testVolunteerUser = null;

  beforeAll(async () => {
    // 1. Obtain Admin JWT
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@janaseva.org', password: 'AdminPassword@123' });
    adminToken = adminLogin.body.data.accessToken;

    // 2. Obtain Volunteer JWT
    const volLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'volunteer@janaseva.org', password: 'Volunteer@123' });
    volunteerToken = volLogin.body.data.accessToken;
    testVolunteerUser = volLogin.body.data.user;
  });

  // =========================================================================
  // Fix A1 & A4: Protect Admin Endpoints and Hub Management
  // =========================================================================
  describe('A1 & A4: Access Control on Admin Endpoints & Hub Management', () => {
    it('Unauthenticated user is rejected with 401 on GET /api/admin/users', async () => {
      const res = await request(app).get('/api/admin/users');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('Volunteer is rejected with 403 on GET /api/admin/users', async () => {
      const res = await request(app)
        .get('/api/admin/users')
        .set('Authorization', `Bearer ${volunteerToken}`);
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('Volunteer is rejected with 403 on GET /api/admin/analytics', async () => {
      const res = await request(app)
        .get('/api/admin/analytics')
        .set('Authorization', `Bearer ${volunteerToken}`);
      expect(res.status).toBe(403);
    });

    it('Admin successfully accesses GET /api/admin/users', async () => {
      const res = await request(app)
        .get('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.users)).toBe(true);
    });

    it('Unauthenticated user is rejected with 401 on POST /api/hubs', async () => {
      const res = await request(app)
        .post('/api/hubs')
        .send({ hubId: 'HUB-TEST-01', name: 'Unauthorized Hub' });
      expect(res.status).toBe(401);
    });

    it('Volunteer is rejected with 403 on POST /api/hubs', async () => {
      const res = await request(app)
        .post('/api/hubs')
        .set('Authorization', `Bearer ${volunteerToken}`)
        .send({ hubId: 'HUB-TEST-02', name: 'Unauthorized Hub' });
      expect(res.status).toBe(403);
    });

    it('Admin can successfully create a Hub via POST /api/hubs', async () => {
      const newHubId = `HUB-REG-${Date.now()}`;
      const res = await request(app)
        .post('/api/hubs')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          hubId: newHubId,
          name: 'Whitefield Community Point',
          address: 'ITPL Main Road, Whitefield',
          city: 'Bengaluru',
          location: { type: 'Point', coordinates: [77.7499, 12.9698] },
          capacity: 400,
          categories: ['food', 'clothing', 'books', 'medical']
        });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.hub.hubId).toBe(newHubId);
    });
  });

  // =========================================================================
  // Fix A3: Block Admin Self-Assignment on Registration & Profile Updates
  // =========================================================================
  describe('A3: Block Self-Assignment of Roles and Status', () => {
    it('Registration with role: admin forces role to volunteer', async () => {
      const testEmail = `attacker.${Date.now()}@example.com`;
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Fake Admin User',
          email: testEmail,
          password: 'Password@123',
          phone: '+91 91111 22222',
          role: 'admin' // Attempted privilege escalation
        });

      expect(res.status).toBe(201);
      expect(res.body.data.user.role).toBe('volunteer');

      // Verify directly from database
      const createdUser = await User.findOne({ email: testEmail });
      expect(createdUser.role).toBe('volunteer');
    });

    it('Profile update cannot elevate role or change account status', async () => {
      const res = await request(app)
        .patch('/api/auth/profile')
        .set('Authorization', `Bearer ${volunteerToken}`)
        .send({
          role: 'admin',
          status: 'suspended',
          name: 'Aarav Updated'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.user.role).toBe('volunteer');
      expect(res.body.data.user.status).toBe('active');
      expect(res.body.data.user.name).toBe('Aarav Updated');

      const dbUser = await User.findById(testVolunteerUser._id);
      expect(dbUser.role).toBe('volunteer');
      expect(dbUser.status).toBe('active');
    });
  });

  // =========================================================================
  // Fix A5: QR Signature Verification with Timing-Safe HMAC
  // =========================================================================
  describe('A5: QR Identity Verification & Cryptographic HMAC Integrity', () => {
    it('Valid HMAC signed QR payload is verified successfully', async () => {
      const validPayload = generateQrIdentityPayload(testVolunteerUser);
      const res = await request(app)
        .post('/api/auth/verify-qr-identity')
        .send({ qrPayload: validPayload });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.volunteerId).toBe('VOL-1001');
    });

    it('Forged or tampered QR signature fails verification', async () => {
      const validPayload = generateQrIdentityPayload(testVolunteerUser);
      // Tamper signature portion
      const parts = validPayload.split(':');
      const forgedPayload = `${parts[0]}:${parts[1]}:bad0000000000000000000000000dead`;

      const res = await request(app)
        .post('/api/auth/verify-qr-identity')
        .send({ qrPayload: forgedPayload });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('Expired QR timestamp fails verification', async () => {
      // Create a payload with an expired timestamp (e.g., 2 hours ago)
      const oldTimestamp = Date.now() - (2 * 60 * 60 * 1000);
      const expiredPayload = `VOL-1001:${oldTimestamp}:fakesig`;

      const res = await request(app)
        .post('/api/auth/verify-qr-identity')
        .send({ qrPayload: expiredPayload });

      expect(res.status).toBe(401);
    });
  });

  // =========================================================================
  // Fix B1: Concurrency-Safe Atomic Collection and Over-Reservation Prevention
  // =========================================================================
  describe('B1: Concurrency-Safe Kiosk Collection and Atomicity', () => {
    it('Concurrent collection requests on the same reservation allow exactly one collection', async () => {
      // 1. Create a fresh test reservation
      const resCreate = await request(app)
        .post('/api/volunteers/reservations')
        .set('Authorization', `Bearer ${volunteerToken}`)
        .send({
          hubId: 'HUB-01',
          batchId: 'BATCH-FOOD-01',
          quantity: 2
        });

      expect(resCreate.status).toBe(201);
      const reservation = resCreate.body.data.reservation;

      const initialBatch = await Inventory.findOne({ batchId: 'BATCH-FOOD-01' });
      const initialReserved = initialBatch.qtyReserved;
      const initialDistributed = initialBatch.qtyDistributed;

      // 2. Fire 2 simultaneous collection confirmation requests
      const req1 = request(app)
        .post('/api/hubs/HUB-01/collection-sessions/confirm')
        .send({
          reservationId: reservation.reservationId,
          volunteerId: 'VOL-1001',
          collectionToken: reservation.collectionToken
        });

      const req2 = request(app)
        .post('/api/hubs/HUB-01/collection-sessions/confirm')
        .send({
          reservationId: reservation.reservationId,
          volunteerId: 'VOL-1001',
          collectionToken: reservation.collectionToken
        });

      const [res1, res2] = await Promise.all([req1, req2]);

      // Exactly one must succeed (200) and the other must be conflict (409)
      const statuses = [res1.status, res2.status].sort();
      expect(statuses).toEqual([200, 409]);

      // Verify inventory was deducted exactly once
      const finalBatch = await Inventory.findOne({ batchId: 'BATCH-FOOD-01' });
      expect(finalBatch.qtyReserved).toBe(initialReserved - 2);
      expect(finalBatch.qtyDistributed).toBe(initialDistributed + 2);
    });
  });

  // =========================================================================
  // Fix B2: Distribution Remaining Balance and Inventory Protection
  // =========================================================================
  describe('B2: Distribution Ledger Validation & Hub Stock Protection', () => {
    it('Cannot distribute more quantity than remaining balance and Hub inventory is never touched', async () => {
      // 1. Check collected items for volunteer
      const collectedRes = await request(app)
        .get('/api/volunteers/collections')
        .set('Authorization', `Bearer ${volunteerToken}`);

      expect(collectedRes.status).toBe(200);
      const items = collectedRes.body.data.items;
      expect(items.length).toBeGreaterThan(0);

      const targetItem = items[0];
      const remaining = targetItem.remainingQuantity;

      // Hub inventory before distribution
      const hubBefore = await Inventory.find({ hubId: targetItem.hubId });
      const hubStockBefore = hubBefore.reduce((acc, curr) => acc + curr.qtyAvailable, 0);

      // 2. Attempt to distribute more than remaining balance
      const overDistributeRes = await request(app)
        .post('/api/volunteers/distributions')
        .set('Authorization', `Bearer ${volunteerToken}`)
        .send({
          reservationId: targetItem.reservationId,
          quantityDistributed: remaining + 50,
          beneficiaryType: 'Individual in need',
          location: 'Koramangala Community Slum'
        });

      expect(overDistributeRes.status).toBe(400);
      expect(overDistributeRes.body.error.code).toBe('EXCEEDS_REMAINING_QUANTITY');

      // 3. Valid distribution of 1 unit
      if (remaining > 0) {
        const validDistributeRes = await request(app)
          .post('/api/volunteers/distributions')
          .set('Authorization', `Bearer ${volunteerToken}`)
          .send({
            reservationId: targetItem.reservationId,
            quantityDistributed: 1,
            beneficiaryType: 'Individual in need',
            location: 'Koramangala Community Slum'
          });

        expect(validDistributeRes.status).toBe(201);
        expect(validDistributeRes.body.data.updatedReservation.remainingQuantity).toBe(remaining - 1);
      }

      // 4. Verify Hub inventory was untouched by distribution
      const hubAfter = await Inventory.find({ hubId: targetItem.hubId });
      const hubStockAfter = hubAfter.reduce((acc, curr) => acc + curr.qtyAvailable, 0);
      expect(hubStockAfter).toBe(hubStockBefore);
    });
  });

  // =========================================================================
  // Fix B3: Donation Category Validation and Idempotency
  // =========================================================================
  describe('B3: Donation Category Validation & Idempotency', () => {
    it('Invalid category is rejected with 400', async () => {
      const res = await request(app)
        .post('/api/hubs/HUB-01/donate')
        .send({
          category: 'electronics',
          quantity: 5,
          itemDescription: 'Used smartphone'
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_CATEGORY');
    });

    it('Duplicate donation request with same idempotencyKey returns replay and does not duplicate inventory', async () => {
      const key = `IDEMP-TEST-${Date.now()}`;
      const payload = {
        category: 'cloth',
        quantity: 10,
        unit: 'sets',
        itemDescription: 'Warm Winter Sweaters',
        idempotencyKey: key
      };

      const invBefore = await Inventory.countDocuments({ itemName: 'Warm Winter Sweaters' });

      // First donation submission
      const res1 = await request(app)
        .post('/api/hubs/HUB-01/donate')
        .send(payload);

      expect(res1.status).toBe(201);
      expect(res1.body.data.accepted).toBe(true);

      const invAfterFirst = await Inventory.countDocuments({ itemName: 'Warm Winter Sweaters' });
      expect(invAfterFirst).toBe(invBefore + 1);

      // Second donation submission with identical key
      const res2 = await request(app)
        .post('/api/hubs/HUB-01/donate')
        .send(payload);

      expect(res2.status).toBe(200);
      expect(res2.body.data.idempotentReplay).toBe(true);

      // Verify no duplicate inventory was created
      const invAfterSecond = await Inventory.countDocuments({ itemName: 'Warm Winter Sweaters' });
      expect(invAfterSecond).toBe(invAfterFirst);
    });
  });

  // =========================================================================
  // Fix C1: Food Safety Expiry Checks and Acceptance/Rejection Rules
  // =========================================================================
  describe('C1: Food Safety Rules & Intake Acceptance/Rejection', () => {
    it('Food with expired or insufficient expiry timestamp is rejected and does not enter inventory', async () => {
      const expiredDate = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
      const res = await request(app)
        .post('/api/hubs/HUB-01/donate')
        .send({
          category: 'food',
          quantity: 20,
          itemDescription: 'Cooked Curry Meals',
          details: {
            expiryDate: expiredDate
          }
        });

      expect(res.status).toBe(201);
      expect(res.body.data.accepted).toBe(false);
      expect(res.body.data.acceptedQuantity).toBe(0);
      expect(res.body.data.rejectedQuantity).toBe(20);
      expect(res.body.data.rejectionReason).toBeDefined();

      // Check Donation record
      const donation = await Donation.findById(res.body.data.donation._id);
      expect(donation.outcome).toBe('rejected');
      expect(donation.acceptedQuantity).toBe(0);

      // Check no inventory batch created
      const inv = await Inventory.findOne({ itemName: 'Cooked Curry Meals' });
      expect(inv).toBeNull();
    });

    it('Fresh food meeting safety threshold is accepted into live inventory', async () => {
      const freshExpiry = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
      const res = await request(app)
        .post('/api/hubs/HUB-01/donate')
        .send({
          category: 'food',
          quantity: 15,
          itemDescription: 'Fresh Pulao Packets',
          details: {
            expiryDate: freshExpiry
          }
        });

      expect(res.status).toBe(201);
      expect(res.body.data.accepted).toBe(true);
      expect(res.body.data.acceptedQuantity).toBe(15);
      expect(res.body.data.rejectedQuantity).toBe(0);

      // Check inventory batch created
      const inv = await Inventory.findOne({ itemName: 'Fresh Pulao Packets' });
      expect(inv).not.toBeNull();
      expect(inv.qtyAvailable).toBe(15);
    });

    it('Damaged non-food items are rejected and never enter eligible inventory', async () => {
      const res = await request(app)
        .post('/api/hubs/HUB-01/donate')
        .send({
          category: 'cloth',
          quantity: 5,
          itemDescription: 'Damaged shirts',
          details: {
            condition: 'damaged'
          }
        });

      expect(res.status).toBe(201);
      expect(res.body.data.accepted).toBe(false);
      expect(res.body.data.rejectedQuantity).toBe(5);

      const inv = await Inventory.findOne({ itemName: 'Damaged shirts' });
      expect(inv).toBeNull();
    });
  });
});
