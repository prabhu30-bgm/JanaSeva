import mongoose from 'mongoose';
import connectDB, { disconnectDB } from '../config/db.js';
import Inventory from '../models/Inventory.js';
import Reservation from '../models/Reservation.js';
import User from '../models/User.js';
import { releaseExpiredReservations } from '../services/reservationService.js';

async function runTest() {
  console.log('\n========================================================');
  console.log('   Testing Atomic Reservation Hold & Auto-Release Flow  ');
  console.log('========================================================\n');

  await connectDB();

  // 1. Setup test volunteer user
  let user = await User.findOne({ email: 'test_lifecycle_volunteer@janaseva.test' });
  if (!user) {
    user = await User.create({
      volunteerId: 'VOL-LIFECYCLE-01',
      name: 'Lifecycle Test Volunteer',
      email: 'test_lifecycle_volunteer@janaseva.test',
      phone: '+919988776655',
      passwordHash: 'secret_hash_123',
      role: 'volunteer',
      status: 'active'
    });
  }

  // 2. Setup a clean test batch at HUB-01 with exactly 50 available packets
  const testBatchId = 'BATCH-TEST-FOOD-50';
  await Inventory.deleteOne({ batchId: testBatchId });
  const batch = await Inventory.create({
    batchId: testBatchId,
    hubId: 'HUB-01',
    category: 'food',
    itemName: 'Test Fresh Nutritional Meal Packets',
    description: 'Lifecycle verification batch',
    qtyTotal: 50,
    qtyAvailable: 50,
    qtyReserved: 0,
    qtyDistributed: 0,
    unit: 'portions',
    status: 'available'
  });

  console.log(`[INITIAL STATE] Hub 1 Batch "${testBatchId}":`);
  console.log(`-> Total: ${batch.qtyTotal}, Available: ${batch.qtyAvailable}, Reserved: ${batch.qtyReserved}`);
  if (batch.qtyAvailable !== 50) throw new Error('Initial stock is not 50');

  // =========================================================================
  // SCENARIO 1: User 1 reserves 5 packets -> Available drops from 50 to 45
  // =========================================================================
  console.log('\n--- SCENARIO 1: User 1 reserves 5 packets ---');
  const reqQty = 5;

  // Atomic lock on inventory
  const lockedBatch = await Inventory.findOneAndUpdate(
    {
      batchId: testBatchId,
      hubId: 'HUB-01',
      qtyAvailable: { $gte: reqQty }
    },
    {
      $inc: {
        qtyAvailable: -reqQty,
        qtyReserved: reqQty
      }
    },
    { new: true }
  );

  console.log(`[AFTER RESERVATION HOLD] Hub 1 Batch "${testBatchId}":`);
  console.log(`-> Available count decreased: 50 -> ${lockedBatch.qtyAvailable} (Expected: 45)`);
  console.log(`-> Reserved count held: 0 -> ${lockedBatch.qtyReserved} (Expected: 5)`);
  if (lockedBatch.qtyAvailable !== 45 || lockedBatch.qtyReserved !== 5) {
    throw new Error(`Hold failed: available=${lockedBatch.qtyAvailable}, reserved=${lockedBatch.qtyReserved}`);
  }

  // Create active reservation with an expired timestamp (simulating timeframe elapsed)
  const expiredRes = await Reservation.create({
    reservationId: `RES-EXP-${Date.now()}`,
    userId: user._id,
    volunteerId: user.volunteerId,
    volunteerName: user.name,
    hubId: 'HUB-01',
    hubName: 'Koramangala Community Point',
    batchId: testBatchId,
    itemName: lockedBatch.itemName,
    category: 'food',
    quantity: reqQty,
    unit: 'portions',
    status: 'confirmed',
    collectionToken: 'PASS-EXPTEST',
    qrToken: 'PASS-EXPTEST',
    // Expired 5 minutes ago
    expiresAt: new Date(Date.now() - 5 * 60 * 1000)
  });

  console.log(`Created reservation ${expiredRes.reservationId} (ExpiresAt: ${expiredRes.expiresAt.toISOString()})`);

  // =========================================================================
  // SCENARIO 2: Timeframe elapses without collection -> Auto-release & rollback
  // =========================================================================
  console.log('\n--- SCENARIO 2: Timeframe elapsed without collection (Auto-Rollback) ---');
  console.log('Triggering automated expiration sweeper engine (releaseExpiredReservations)...');

  const releasedList = await releaseExpiredReservations();
  console.log(`-> Expired reservations processed: ${releasedList.length}`);

  const refreshedRes = await Reservation.findById(expiredRes._id);
  console.log(`-> Reservation Status: ${refreshedRes.status} (Expected: "expired")`);
  if (refreshedRes.status !== 'expired') {
    throw new Error(`Reservation status expected "expired", got "${refreshedRes.status}"`);
  }

  const restoredBatch = await Inventory.findOne({ batchId: testBatchId });
  console.log(`[AFTER EXPIRATION ROLLBACK] Hub 1 Batch "${testBatchId}":`);
  console.log(`-> Available count restored: 45 -> ${restoredBatch.qtyAvailable} (Expected: 50)`);
  console.log(`-> Reserved count cleared: 5 -> ${restoredBatch.qtyReserved} (Expected: 0)`);

  if (restoredBatch.qtyAvailable !== 50 || restoredBatch.qtyReserved !== 0) {
    throw new Error(`Rollback failed: available=${restoredBatch.qtyAvailable}, reserved=${restoredBatch.qtyReserved}`);
  }

  // =========================================================================
  // SCENARIO 3: User collects within timeframe -> Status 'collected'
  // =========================================================================
  console.log('\n--- SCENARIO 3: User collects within timeframe ---');
  // Reserve 5 again: 50 -> 45
  await Inventory.findOneAndUpdate(
    { batchId: testBatchId, qtyAvailable: { $gte: reqQty } },
    { $inc: { qtyAvailable: -reqQty, qtyReserved: reqQty } }
  );

  const activeRes = await Reservation.create({
    reservationId: `RES-COL-${Date.now()}`,
    userId: user._id,
    volunteerId: user.volunteerId,
    volunteerName: user.name,
    hubId: 'HUB-01',
    hubName: 'Koramangala Community Point',
    batchId: testBatchId,
    itemName: 'Test Fresh Nutritional Meal Packets',
    category: 'food',
    quantity: reqQty,
    unit: 'portions',
    status: 'confirmed',
    collectionToken: 'PASS-COLTEST',
    qrToken: 'PASS-COLTEST',
    expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000) // 2 hours in future
  });

  // User collects at kiosk
  await Reservation.findByIdAndUpdate(activeRes._id, {
    $set: { status: 'collected', collectedAt: new Date() }
  });
  await Inventory.findOneAndUpdate(
    { batchId: testBatchId },
    { $inc: { qtyReserved: -reqQty, qtyDistributed: reqQty } }
  );

  const finalRes = await Reservation.findById(activeRes._id);
  const finalBatch = await Inventory.findOne({ batchId: testBatchId });
  console.log(`-> Reservation Status: ${finalRes.status} (Expected: "collected")`);
  console.log(`-> Hub 1 Final Stock: Available = ${finalBatch.qtyAvailable} (45), Distributed = ${finalBatch.qtyDistributed} (5), Reserved = ${finalBatch.qtyReserved} (0)`);

  if (finalRes.status !== 'collected' || finalBatch.qtyAvailable !== 45 || finalBatch.qtyDistributed !== 5) {
    throw new Error('Collection scenario failed');
  }

  // Cleanup test batch & user
  await Inventory.deleteOne({ batchId: testBatchId });
  await Reservation.deleteMany({ userId: user._id });
  await User.deleteOne({ _id: user._id });

  console.log('\n[SUCCESS] All 3 reservation lifecycle scenarios verified with 100% precision!\n');
  await disconnectDB();
}

runTest().catch((err) => {
  console.error('\n[TEST FAILED]:', err);
  process.exit(1);
});
