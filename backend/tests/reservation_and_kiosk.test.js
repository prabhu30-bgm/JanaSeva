import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import connectDB, { disconnectDB } from '../src/config/db.js';
import Inventory from '../src/models/Inventory.js';

describe('Reservation, Concurrency, Kiosk & Distribution Pipeline', () => {
  let volunteerToken = null;
  let batchId = 'BATCH-FOOD-01';
  let hubId = 'HUB-01';

  beforeAll(async () => {
    await connectDB();

    // Login as volunteer to obtain token
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'volunteer@janaseva.org',
        password: 'Volunteer@123'
      });
    volunteerToken = loginRes.body.data.accessToken;
  });

  afterAll(async () => {
    await disconnectDB();
  });

  it('Creating reservation atomically locks stock and updates inventory', async () => {
    // 1. Check initial stock
    const initialBatch = await Inventory.findOne({ batchId });
    const initialAvailable = initialBatch.qtyAvailable;
    const initialReserved = initialBatch.qtyReserved;

    const reserveQty = 5;

    // 2. Create reservation
    const res = await request(app)
      .post('/api/volunteers/reservations')
      .set('Authorization', `Bearer ${volunteerToken}`)
      .send({
        hubId,
        batchId,
        quantity: reserveQty
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    const reservation = res.body.data.reservation;
    expect(reservation.status).toBe('confirmed');
    expect(reservation.collectionToken).toBeDefined();

    // 3. Verify atomic inventory stock transition
    const updatedBatch = await Inventory.findOne({ batchId });
    expect(updatedBatch.qtyAvailable).toBe(initialAvailable - reserveQty);
    expect(updatedBatch.qtyReserved).toBe(initialReserved + reserveQty);

    // 4. Kiosk pass verification
    const passVerifyRes = await request(app)
      .post(`/api/hubs/${hubId}/collection-sessions/verify-pass`)
      .send({
        passPayload: reservation.collectionToken
      });

    expect(passVerifyRes.status).toBe(200);
    expect(passVerifyRes.body.success).toBe(true);
    expect(passVerifyRes.body.data.reservation.reservationId).toBe(reservation.reservationId);

    // 5. Kiosk collection confirmation
    const confirmRes = await request(app)
      .post(`/api/hubs/${hubId}/collection-sessions/confirm`)
      .set('Idempotency-Key', `IDEM-TEST-${reservation.reservationId}`)
      .send({
        reservationId: reservation.reservationId,
        volunteerId: 'VOL-1001',
        collectionToken: reservation.collectionToken
      });

    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.success).toBe(true);
    expect(confirmRes.body.data.reservation.status).toBe('collected');

    // 6. Verify inventory transition from reserved to distributed
    const finalBatch = await Inventory.findOne({ batchId });
    expect(finalBatch.qtyReserved).toBe(updatedBatch.qtyReserved - reserveQty);
    expect(finalBatch.qtyDistributed).toBe(updatedBatch.qtyDistributed + reserveQty);

    // 7. Test Idempotency: Repeating confirm does not deduct stock again
    const repeatRes = await request(app)
      .post(`/api/hubs/${hubId}/collection-sessions/confirm`)
      .set('Idempotency-Key', `IDEM-TEST-${reservation.reservationId}`)
      .send({
        reservationId: reservation.reservationId,
        volunteerId: 'VOL-1001',
        collectionToken: reservation.collectionToken
      });

    expect(repeatRes.status).toBe(200);
    const afterRepeatBatch = await Inventory.findOne({ batchId });
    expect(afterRepeatBatch.qtyDistributed).toBe(finalBatch.qtyDistributed);

    // 8. Record distribution
    const distRes = await request(app)
      .post('/api/volunteers/distributions')
      .set('Authorization', `Bearer ${volunteerToken}`)
      .send({
        reservationId: reservation.reservationId,
        quantityDistributed: reserveQty,
        notes: 'Handed over directly to families at Community Shelter',
        location: 'Koramangala Community Shelter'
      });

    expect(distRes.status).toBe(201);
    expect(distRes.body.success).toBe(true);
    expect(distRes.body.data.distribution.quantityDistributed).toBe(reserveQty);
  });

  it('Over-reservation prevention: Requesting more than available stock fails with 400 INSUFFICIENT_STOCK', async () => {
    const currentBatch = await Inventory.findOne({ batchId });
    const excessiveQty = currentBatch.qtyAvailable + 9999;

    const res = await request(app)
      .post('/api/volunteers/reservations')
      .set('Authorization', `Bearer ${volunteerToken}`)
      .send({
        hubId,
        batchId,
        quantity: excessiveQty
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
  });

  it('Reservation cancellation restores reserved quantity back to available stock', async () => {
    const cancelQty = 2;

    // Create reservation to be cancelled
    const resCreate = await request(app)
      .post('/api/volunteers/reservations')
      .set('Authorization', `Bearer ${volunteerToken}`)
      .send({
        hubId,
        batchId,
        quantity: cancelQty
      });

    const resId = resCreate.body.data.reservation.reservationId;

    const batchBeforeCancel = await Inventory.findOne({ batchId });

    // Cancel reservation
    const resCancel = await request(app)
      .post(`/api/volunteers/reservations/${resId}/cancel`)
      .set('Authorization', `Bearer ${volunteerToken}`)
      .send({
        reason: 'Change in distribution logistics'
      });

    expect(resCancel.status).toBe(200);
    expect(resCancel.body.success).toBe(true);
    expect(resCancel.body.data.reservation.status).toBe('cancelled');

    // Verify stock returned
    const batchAfterCancel = await Inventory.findOne({ batchId });
    expect(batchAfterCancel.qtyAvailable).toBe(batchBeforeCancel.qtyAvailable + cancelQty);
    expect(batchAfterCancel.qtyReserved).toBe(batchBeforeCancel.qtyReserved - cancelQty);
  });
});

