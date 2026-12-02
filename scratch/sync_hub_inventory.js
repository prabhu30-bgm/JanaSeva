import mongoose from 'mongoose';
import connectDB, { disconnectDB } from '../backend/src/config/db.js';
import Inventory from '../backend/src/models/Inventory.js';

const batches = [
  // HUB-01: Koramangala
  {
    batchId: 'BATCH-H01-CLOTH',
    hubId: 'HUB-01',
    category: 'cloth',
    itemName: 'Cloth',
    description: 'Sanitized community apparel and warm clothing.',
    qtyTotal: 15,
    qtyAvailable: 15,
    qtyReserved: 0,
    qtyDistributed: 0,
    unit: 'items',
    status: 'available'
  },
  {
    batchId: 'BATCH-H01-OTHER',
    hubId: 'HUB-01',
    category: 'other',
    itemName: 'Other',
    description: 'First aid kits and personal hygiene care supplies.',
    qtyTotal: 30,
    qtyAvailable: 30,
    qtyReserved: 0,
    qtyDistributed: 0,
    unit: 'kits',
    status: 'available'
  },
  // HUB-02: Indiranagar
  {
    batchId: 'BATCH-H02-FOOD',
    hubId: 'HUB-02',
    category: 'food',
    itemName: 'Food',
    description: 'Dry food grains and ready nutrition meal packs.',
    qtyTotal: 20,
    qtyAvailable: 20,
    qtyReserved: 0,
    qtyDistributed: 0,
    unit: 'portions',
    status: 'available'
  },
  {
    batchId: 'BATCH-H02-BOOK',
    hubId: 'HUB-02',
    category: 'books',
    itemName: 'Books',
    description: 'Educational books and school reference materials.',
    qtyTotal: 25,
    qtyAvailable: 25,
    qtyReserved: 0,
    qtyDistributed: 0,
    unit: 'books',
    status: 'available'
  },
  {
    batchId: 'BATCH-H02-OTHER',
    hubId: 'HUB-02',
    category: 'other',
    itemName: 'Other',
    description: 'General community resource kits and sanitizers.',
    qtyTotal: 15,
    qtyAvailable: 15,
    qtyReserved: 0,
    qtyDistributed: 0,
    unit: 'kits',
    status: 'available'
  },
  // HUB-03: Malleshwaram
  {
    batchId: 'BATCH-H03-FOOD',
    hubId: 'HUB-03',
    category: 'food',
    itemName: 'Food',
    description: 'Packaged groceries and essential grains.',
    qtyTotal: 15,
    qtyAvailable: 15,
    qtyReserved: 0,
    qtyDistributed: 0,
    unit: 'portions',
    status: 'available'
  },
  {
    batchId: 'BATCH-H03-CLOTH',
    hubId: 'HUB-03',
    category: 'cloth',
    itemName: 'Cloth',
    description: 'Clean children apparel and blankets.',
    qtyTotal: 10,
    qtyAvailable: 10,
    qtyReserved: 0,
    qtyDistributed: 0,
    unit: 'items',
    status: 'available'
  },
  {
    batchId: 'BATCH-H03-OTHER',
    hubId: 'HUB-03',
    category: 'other',
    itemName: 'Other',
    description: 'Medical health packs and dental kits.',
    qtyTotal: 10,
    qtyAvailable: 10,
    qtyReserved: 0,
    qtyDistributed: 0,
    unit: 'kits',
    status: 'available'
  },
  // HUB-04: Jayanagar
  {
    batchId: 'BATCH-H04-FOOD',
    hubId: 'HUB-04',
    category: 'food',
    itemName: 'Food',
    description: 'Balanced vegetable meal packets.',
    qtyTotal: 10,
    qtyAvailable: 10,
    qtyReserved: 0,
    qtyDistributed: 0,
    unit: 'portions',
    status: 'available'
  },
  {
    batchId: 'BATCH-H04-CLOTH',
    hubId: 'HUB-04',
    category: 'cloth',
    itemName: 'Cloth',
    description: 'Adult coats, sweaters, and shirts.',
    qtyTotal: 15,
    qtyAvailable: 15,
    qtyReserved: 0,
    qtyDistributed: 0,
    unit: 'items',
    status: 'available'
  },
  {
    batchId: 'BATCH-H04-BOOK',
    hubId: 'HUB-04',
    category: 'books',
    itemName: 'Books',
    description: 'Children story books and workbooks.',
    qtyTotal: 15,
    qtyAvailable: 15,
    qtyReserved: 0,
    qtyDistributed: 0,
    unit: 'books',
    status: 'available'
  }
];

async function run() {
  await connectDB();
  for (const b of batches) {
    await Inventory.findOneAndUpdate({ batchId: b.batchId }, b, { upsert: true, new: true });
  }
  console.log('Successfully upserted multi-hub batches!');
  await disconnectDB();
}

run();
