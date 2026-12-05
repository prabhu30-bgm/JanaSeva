import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Hub from '../models/Hub.js';
import Category from '../models/Category.js';
import Inventory from '../models/Inventory.js';
import Reservation from '../models/Reservation.js';
import Distribution from '../models/Distribution.js';
import Donation from '../models/Donation.js';
import Activity from '../models/Activity.js';
import Notification from '../models/Notification.js';
import connectDB, { disconnectDB } from '../config/db.js';
import logger from '../utils/logger.js';

export const seedDatabase = async () => {
  logger.info('Starting database seeding...');

  // 1. Categories
  const categories = [
    {
      categoryId: 'food',
      name: 'Food',
      code: 'food',
      emoji: '🍲',
      tagline: 'Prepared nutritious meals & non-perishable food grains',
      description: 'Wholesome cooked meals, ration kits, dry legumes, rice, and sealed packaged nutrition.',
      units: ['portions', 'packets', 'kg', 'boxes'],
      defaultUnit: 'portions',
      supportedHubCategoryKey: 'food',
      isActive: true,
      guidance: {
        packingTimeRequirement: 'Prepared cooked meals must be deposited within 2 hours of packaging.',
        consumptionDeadline: 'Cooked food must have a minimum 4-hour shelf life before expiry at time of deposit.',
        safetyConditions: [
          'Food must be packed in clean, food-grade airtight containers or sealed foil packets.',
          'Clear labeling indicating vegetarian/non-vegetarian and preparation timestamp.',
          'Must not be spoiled, sour, fermented, or stored in direct sunlight.'
        ]
      }
    },
    {
      categoryId: 'cloth',
      name: 'Cloth',
      code: 'clothing',
      emoji: '👕',
      tagline: 'Wearable garments, warm winter wear, and clean blankets',
      description: "Men's, women's, and children's everyday clothing, warm woolens, sweaters, jackets, and clean bedsheets.",
      units: ['items', 'sets', 'pairs', 'bundles'],
      defaultUnit: 'items',
      supportedHubCategoryKey: 'clothing',
      isActive: true,
      guidance: {
        cleanliness: 'Must be freshly laundered, completely dry, and free of mildew or odors.',
        condition: 'Gently worn or new. All buttons, zippers, and seams must be intact.',
        restrictions: ['Strictly no undergarments or intimate apparel.', 'No torn, stained, or bleached garments.']
      }
    },
    {
      categoryId: 'books',
      name: 'Books',
      code: 'books',
      emoji: '📚',
      tagline: 'Educational textbooks, storybooks, and study stationery',
      description: 'School curriculum textbooks (grades 1–12), storybooks, encyclopedias, unused notebooks, and stationery kits.',
      units: ['books', 'sets', 'bundles', 'kits'],
      defaultUnit: 'books',
      supportedHubCategoryKey: 'books',
      isActive: true,
      guidance: {
        condition: 'Readable, complete pages, intact bindings.',
        usability: 'Current curriculum textbooks (CBSE, ICSE, State Board) and children literature prioritized.'
      }
    },
    {
      categoryId: 'other',
      name: 'Other',
      code: 'medical',
      emoji: '📦',
      tagline: 'Personal hygiene kits, first aid supplies & essential utility items',
      description: 'Unopened personal care kits, sanitary napkins, antiseptics, bandages, school bags, and durable umbrellas.',
      units: ['kits', 'packs', 'items', 'units'],
      defaultUnit: 'kits',
      supportedHubCategoryKey: 'medical',
      isActive: true,
      guidance: {
        safetyConditions: [
          'All hygiene and medical products must be brand-new, unopened, and within validity expiry.',
          'Strictly no prescription medicines or opened syrups.'
        ]
      }
    }
  ];

  for (const cat of categories) {
    await Category.findOneAndUpdate({ categoryId: cat.categoryId }, cat, { upsert: true, new: true });
  }
  logger.info(`Seeded ${categories.length} categories.`);

  // 2. Hubs
  const hubs = [
    {
      hubId: 'HUB-01',
      name: 'Koramangala Community Point',
      address: '80 Feet Rd, 4th Block, Koramangala',
      city: 'Bengaluru',
      location: { type: 'Point', coordinates: [77.6245, 12.9352] },
      capacity: 500,
      currentOccupancy: 158,
      operatingStatus: 'active',
      operatingHours: '08:00 AM - 08:00 PM',
      contactPhone: '+91 80 2553 0001',
      categories: ['food', 'clothing', 'books', 'medical']
    },
    {
      hubId: 'HUB-02',
      name: 'Indiranagar Redistribution Center',
      address: '100 Feet Rd, HAL 2nd Stage, Indiranagar',
      city: 'Bengaluru',
      location: { type: 'Point', coordinates: [77.6408, 12.9784] },
      capacity: 600,
      currentOccupancy: 120,
      operatingStatus: 'active',
      operatingHours: '08:00 AM - 08:30 PM',
      contactPhone: '+91 80 2520 0002',
      categories: ['food', 'clothing', 'books', 'medical']
    },
    {
      hubId: 'HUB-03',
      name: 'Malleshwaram Seva Point',
      address: 'Margosa Road, 8th Cross, Malleshwaram',
      city: 'Bengaluru',
      location: { type: 'Point', coordinates: [77.5685, 13.0031] },
      capacity: 450,
      currentOccupancy: 85,
      operatingStatus: 'active',
      operatingHours: '09:00 AM - 07:30 PM',
      contactPhone: '+91 80 2334 0003',
      categories: ['food', 'clothing', 'books', 'medical']
    },
    {
      hubId: 'HUB-04',
      name: 'Jayanagar Resource Hub',
      address: '9th Main Rd, 4th Block, Jayanagar',
      city: 'Bengaluru',
      location: { type: 'Point', coordinates: [77.5938, 12.9250] },
      capacity: 550,
      currentOccupancy: 95,
      operatingStatus: 'active',
      operatingHours: '08:30 AM - 08:00 PM',
      contactPhone: '+91 80 2656 0004',
      categories: ['food', 'clothing', 'books', 'medical']
    }
  ];

  for (const h of hubs) {
    await Hub.findOneAndUpdate({ hubId: h.hubId }, h, { upsert: true, new: true });
  }
  logger.info(`Seeded ${hubs.length} Hub points.`);

  // 3. Users (Admin & Volunteers)
  const existingAdmin = await User.findOne({ email: 'basavaprabhukudenatti@gmail.com' });
  if (!existingAdmin) {
    const admin = new User({
      name: 'Basavaprabhu Kudenatti',
      email: 'basavaprabhukudenatti@gmail.com',
      passwordHash: 'basavaprabhuSK019',
      phone: '+91 98450 11223',
      role: 'admin',
      status: 'active',
      isContactVerified: true
    });
    await admin.save();
    logger.info('Created default Admin user: basavaprabhukudenatti@gmail.com / basavaprabhuSK019');
  }

  let volunteerUser = await User.findOne({ email: 'volunteer@janaseva.org' });
  if (!volunteerUser) {
    volunteerUser = new User({
      name: 'Aarav Sharma',
      email: 'volunteer@janaseva.org',
      passwordHash: 'Volunteer@123',
      phone: '+91 98450 33445',
      volunteerId: 'VOL-1001',
      role: 'volunteer',
      status: 'active',
      isContactVerified: true,
      points: 140,
      level: 'Senior Community Volunteer',
      assignedHubs: ['HUB-01', 'HUB-02']
    });
    await volunteerUser.save();
    logger.info('Created default Volunteer: volunteer@janaseva.org / Volunteer@123 (VOL-1001)');
  }

  const existingVol2 = await User.findOne({ email: 'priya.patel@janaseva.org' });
  if (!existingVol2) {
    const vol2 = new User({
      name: 'Priya Patel',
      email: 'priya.patel@janaseva.org',
      passwordHash: 'Volunteer@123',
      phone: '+91 98450 55667',
      volunteerId: 'VOL-1002',
      role: 'volunteer',
      status: 'active',
      isContactVerified: true,
      points: 95,
      level: 'Community Volunteer',
      assignedHubs: ['HUB-03']
    });
    await vol2.save();
    logger.info('Created second Volunteer: priya.patel@janaseva.org / Volunteer@123 (VOL-1002)');
  }

  // 4. Authoritative Inventory Items (Multi-hub realistic stock across Food, Cloth, Books, Other)
  await Inventory.deleteMany({});

  const inventoryItems = [
    // HUB-01: Koramangala
    {
      batchId: 'BATCH-FOOD-01',
      hubId: 'HUB-01',
      category: 'food',
      itemName: 'Food',
      description: 'Nutritious cooked meals and essential food grains.',
      qtyTotal: 85,
      qtyAvailable: 85,
      qtyReserved: 0,
      qtyDistributed: 10,
      unit: 'portions',
      isPerishable: true,
      dietaryType: 'Vegetarian',
      storageLocker: 'Hot Box A-02',
      status: 'available'
    },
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
      storageLocker: 'Textile Bay A-01',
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
      storageLocker: 'Care Bay A-01',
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
      isPerishable: true,
      dietaryType: 'Vegetarian',
      storageLocker: 'Hot Box B-01',
      status: 'available'
    },
    {
      batchId: 'BATCH-CLOTH-01',
      hubId: 'HUB-02',
      category: 'cloth',
      itemName: 'Cloth',
      description: 'Clean, sanitized clothing and warm winter blankets.',
      qtyTotal: 58,
      qtyAvailable: 58,
      qtyReserved: 0,
      qtyDistributed: 2,
      unit: 'items',
      storageLocker: 'Textile Bay B-01',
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
      storageLocker: 'Shelf B-01',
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
      storageLocker: 'Med Bay B-01',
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
      isPerishable: true,
      dietaryType: 'Vegetarian',
      storageLocker: 'Hot Box C-01',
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
      storageLocker: 'Textile Bay C-01',
      status: 'available'
    },
    {
      batchId: 'BATCH-BOOK-01',
      hubId: 'HUB-03',
      category: 'books',
      itemName: 'Books',
      description: 'School textbooks, study materials, and notebooks.',
      qtyTotal: 65,
      qtyAvailable: 65,
      qtyReserved: 0,
      qtyDistributed: 0,
      unit: 'books',
      storageLocker: 'Shelf C-01',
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
      storageLocker: 'Med Bay C-01',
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
      isPerishable: true,
      dietaryType: 'Vegetarian',
      storageLocker: 'Hot Box D-01',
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
      storageLocker: 'Textile Bay D-01',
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
      storageLocker: 'Shelf D-01',
      status: 'available'
    },
    {
      batchId: 'BATCH-MED-01',
      hubId: 'HUB-04',
      category: 'other',
      itemName: 'Other',
      description: 'Personal hygiene supplies and first aid care kits.',
      qtyTotal: 65,
      qtyAvailable: 65,
      qtyReserved: 0,
      qtyDistributed: 0,
      unit: 'kits',
      storageLocker: 'Med Cabinet M-01',
      status: 'available'
    }
  ];

  for (const item of inventoryItems) {
    await Inventory.findOneAndUpdate({ batchId: item.batchId }, item, { upsert: true, new: true });
  }
  logger.info(`Seeded ${inventoryItems.length} inventory batches.`);

  // 5. Seed an active reservation for default volunteer
  const existingRes = await Reservation.findOne({ reservationId: 'RES-2026-001' });
  if (!existingRes && volunteerUser) {
    const resDoc = new Reservation({
      reservationId: 'RES-2026-001',
      userId: volunteerUser._id,
      volunteerId: volunteerUser.volunteerId,
      volunteerName: volunteerUser.name,
      hubId: 'HUB-01',
      hubName: 'Koramangala Community Point',
      batchId: 'BATCH-FOOD-01',
      itemName: 'Nutritious Rice & Lentil Meal Packs',
      category: 'food',
      quantity: 10,
      unit: 'portions',
      status: 'confirmed',
      collectionToken: 'PASS-8472',
      qrToken: 'PASS-8472',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
    });
    await resDoc.save();
    logger.info('Created demo reservation: RES-2026-001 (Pass: PASS-8472)');
  }

  // 6. Seed past distributions
  const existingDist = await Distribution.findOne({ distributionId: 'DIST-2026-001' });
  if (!existingDist && volunteerUser) {
    const distDoc = new Distribution({
      distributionId: 'DIST-2026-001',
      volunteerId: volunteerUser.volunteerId,
      volunteerName: volunteerUser.name,
      reservationId: 'RES-2026-000',
      hubId: 'HUB-01',
      category: 'food',
      itemName: 'Nutritious Rice & Lentil Meal Packs',
      quantityDistributed: 25,
      unit: 'portions',
      location: 'Koramangala Labor Colony Transit Camp',
      notes: 'Distributed to 12 families during afternoon community round.',
      distributedAt: new Date(Date.now() - 48 * 60 * 60 * 1000)
    });
    await distDoc.save();
    logger.info('Created demo distribution record: DIST-2026-001');
  }

  // 7. Seed activities
  const actCount = await Activity.countDocuments();
  if (actCount === 0 && volunteerUser) {
    await Activity.create([
      {
        activityId: 'ACT-001',
        userId: volunteerUser._id,
        volunteerId: volunteerUser.volunteerId,
        hubId: 'HUB-01',
        actionType: 'DISTRIBUTION_RECORDED',
        description: 'Completed community distribution of 25 meal portions'
      },
      {
        activityId: 'ACT-002',
        userId: volunteerUser._id,
        volunteerId: volunteerUser.volunteerId,
        hubId: 'HUB-01',
        actionType: 'RESERVATION_CREATED',
        description: 'Reserved 10 portions of Nutritious Rice & Lentil Meal Packs'
      }
    ]);
  }

  // 8. Seed notifications
  const notifCount = await Notification.countDocuments();
  if (notifCount === 0 && volunteerUser) {
    await Notification.create([
      {
        notificationId: 'NOTIF-001',
        userId: volunteerUser._id,
        volunteerId: volunteerUser.volunteerId,
        title: 'Collection Pass Ready',
        message: 'Your reservation at Koramangala Hub is confirmed. Use pass code PASS-8472 at the kiosk.',
        type: 'reservation',
        link: '/volunteer/reservations'
      },
      {
        notificationId: 'NOTIF-002',
        userId: volunteerUser._id,
        volunteerId: volunteerUser.volunteerId,
        title: 'New Hub Stock Alert',
        message: 'Fresh winter clothing packages just added to Indiranagar Hub Point.',
        type: 'inventory',
        link: '/volunteer/reservations'
      }
    ]);
  }

  logger.info('Database seeding completed successfully.');
};

export const autoSeedIfEmpty = async () => {
  if (globalThis.__janasevaSeedCompleted) {
    return;
  }
  if (!globalThis.__janasevaSeedPromise) {
    globalThis.__janasevaSeedPromise = (async () => {
      try {
        const adminCount = await User.countDocuments({ role: 'admin' });
        if (adminCount === 0) {
          logger.info('No admin user found. Ensuring initial administrator account...');
          const salt = await bcrypt.genSalt(10);
          const hashedPass = await bcrypt.hash('basavaprabhuSK019', salt);
          await User.findOneAndUpdate(
            { email: 'basavaprabhukudenatti@gmail.com' },
            {
              $setOnInsert: {
                name: 'Basavaprabhu Kudenatti',
                email: 'basavaprabhukudenatti@gmail.com',
                passwordHash: hashedPass,
                phone: '+91 98450 11223',
                role: 'admin',
                status: 'active',
                isContactVerified: true,
                emailVerified: true
              }
            },
            { upsert: true }
          );
        }

        const hubCount = await Hub.countDocuments();
        if (hubCount === 0) {
          logger.info('No hubs found in DB. Seeding initial JanaSeva Hub points...');
          const defaultHubs = [
            {
              hubId: 'HUB-01',
              name: 'Koramangala Community Point',
              locality: 'Koramangala',
              address: '80 Feet Rd, 4th Block, Koramangala',
              city: 'Bengaluru',
              location: { type: 'Point', coordinates: [77.6245, 12.9352] },
              lat: 12.9352,
              lng: 77.6245,
              capacity: 500,
              currentOccupancy: 158,
              operatingStatus: 'active',
              operatingHours: '08:00 AM - 08:00 PM',
              contactPhone: '+91 80 2553 0001',
              coordinatorName: 'Aarav Sharma',
              categories: ['food', 'clothing', 'books', 'medical']
            },
            {
              hubId: 'HUB-02',
              name: 'Indiranagar Redistribution Center',
              locality: 'Indiranagar',
              address: '100 Feet Rd, HAL 2nd Stage, Indiranagar',
              city: 'Bengaluru',
              location: { type: 'Point', coordinates: [77.6408, 12.9784] },
              lat: 12.9784,
              lng: 77.6408,
              capacity: 600,
              currentOccupancy: 120,
              operatingStatus: 'active',
              operatingHours: '08:00 AM - 08:30 PM',
              contactPhone: '+91 80 2520 0002',
              coordinatorName: 'Priya Patel',
              categories: ['food', 'clothing', 'books', 'medical']
            },
            {
              hubId: 'HUB-03',
              name: 'Malleshwaram Seva Point',
              locality: 'Malleshwaram',
              address: 'Margosa Road, 8th Cross, Malleshwaram',
              city: 'Bengaluru',
              location: { type: 'Point', coordinates: [77.5685, 13.0031] },
              lat: 13.0031,
              lng: 77.5685,
              capacity: 450,
              currentOccupancy: 85,
              operatingStatus: 'active',
              operatingHours: '09:00 AM - 07:30 PM',
              contactPhone: '+91 80 2334 0003',
              coordinatorName: 'Rajesh Hegde',
              categories: ['food', 'clothing', 'books', 'medical']
            },
            {
              hubId: 'HUB-04',
              name: 'Jayanagar Resource Hub',
              locality: 'Jayanagar',
              address: '9th Main Rd, 4th Block, Jayanagar',
              city: 'Bengaluru',
              location: { type: 'Point', coordinates: [77.5938, 12.9250] },
              lat: 12.9250,
              lng: 77.5938,
              capacity: 550,
              currentOccupancy: 95,
              operatingStatus: 'active',
              operatingHours: '08:30 AM - 08:00 PM',
              contactPhone: '+91 80 2656 0004',
              coordinatorName: 'Sunita Rao',
              categories: ['food', 'clothing', 'books', 'medical']
            }
          ];
          await Hub.bulkWrite(
            defaultHubs.map((hub) => ({
              updateOne: {
                filter: { hubId: hub.hubId },
                update: { $setOnInsert: hub },
                upsert: true
              }
            })),
            { ordered: false }
          );
          logger.info('Seeded initial Hub points safely.');
        }

        globalThis.__janasevaSeedCompleted = true;
      } catch (err) {
        logger.warn('Auto-seed check notice:', err.message);
      } finally {
        globalThis.__janasevaSeedPromise = null;
      }
    })();
  }
  return globalThis.__janasevaSeedPromise;
};

// If run directly from CLI
if (process.argv[1]?.endsWith('seed.js')) {
  (async () => {
    try {
      await connectDB();
      await seedDatabase();
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      logger.error('Seeding script failed:', err);
      process.exit(1);
    }
  })();
}

export default seedDatabase;

