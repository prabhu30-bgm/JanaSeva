import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB, { disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import Hub from '../models/Hub.js';
import Category from '../models/Category.js';
import Inventory from '../models/Inventory.js';
import Reservation from '../models/Reservation.js';
import Distribution from '../models/Distribution.js';
import Donation from '../models/Donation.js';
import Activity from '../models/Activity.js';
import Notification from '../models/Notification.js';

async function purgeDatabaseExceptAdmin() {
  try {
    console.log('[CLEANUP] Connecting to MongoDB...');
    await connectDB();

    console.log('[CLEANUP] Purging resources, stock, hubs, reservations, distributions, donations, activities, notifications, and categories...');
    const deletedHubs = await Hub.deleteMany({});
    const deletedInventory = await Inventory.deleteMany({});
    const deletedCategories = await Category.deleteMany({});
    const deletedReservations = await Reservation.deleteMany({});
    const deletedDistributions = await Distribution.deleteMany({});
    const deletedDonations = await Donation.deleteMany({});
    const deletedActivities = await Activity.deleteMany({});
    const deletedNotifications = await Notification.deleteMany({});

    console.log(`- Hubs deleted: ${deletedHubs.deletedCount}`);
    console.log(`- Inventory items deleted: ${deletedInventory.deletedCount}`);
    console.log(`- Categories deleted: ${deletedCategories.deletedCount}`);
    console.log(`- Reservations deleted: ${deletedReservations.deletedCount}`);
    console.log(`- Distributions deleted: ${deletedDistributions.deletedCount}`);
    console.log(`- Donations deleted: ${deletedDonations.deletedCount}`);
    console.log(`- Activities deleted: ${deletedActivities.deletedCount}`);
    console.log(`- Notifications deleted: ${deletedNotifications.deletedCount}`);

    console.log('[CLEANUP] Purging all non-admin users...');
    const deletedUsers = await User.deleteMany({
      $and: [
        { role: { $ne: 'admin' } },
        { email: { $ne: 'admin@janaseva.org' } }
      ]
    });
    console.log(`- Non-admin users deleted: ${deletedUsers.deletedCount}`);

    // Ensure Admin account is intact and active
    let admin = await User.findOne({ email: 'admin@janaseva.org' });
    if (!admin) {
      console.log('[CLEANUP] Recreating default admin user...');
      admin = new User({
        name: 'JanaSeva Admin',
        email: 'admin@janaseva.org',
        passwordHash: 'AdminPassword@123',
        phone: '+91 98450 11223',
        role: 'admin',
        status: 'active',
        isContactVerified: true
      });
      await admin.save();
      console.log('[CLEANUP] Admin user created.');
    } else {
      admin.role = 'admin';
      admin.status = 'active';
      admin.isContactVerified = true;
      admin.passwordHash = 'AdminPassword@123';
      await admin.save();
      console.log('[CLEANUP] Admin user verified and updated to active status.');
    }

    // Verify remaining users in DB
    const remainingUsers = await User.find({}, 'name email role status');
    console.log('\n[SUMMARY] Remaining users in database:');
    console.table(remainingUsers.map(u => ({ name: u.name, email: u.email, role: u.role, status: u.status })));

    // Verify all other collections are 0
    const countHubs = await Hub.countDocuments();
    const countInventory = await Inventory.countDocuments();
    const countReservations = await Reservation.countDocuments();
    const countDistributions = await Distribution.countDocuments();
    const countDonations = await Donation.countDocuments();
    const countActivities = await Activity.countDocuments();
    const countNotifications = await Notification.countDocuments();

    console.log('\n[SUMMARY] Collection document counts:');
    console.log({
      Users: remainingUsers.length,
      Hubs: countHubs,
      Inventory: countInventory,
      Reservations: countReservations,
      Distributions: countDistributions,
      Donations: countDonations,
      Activities: countActivities,
      Notifications: countNotifications
    });

    console.log('\n[SUCCESS] Database cleanup completed successfully. Only admin login details remain.');
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('[ERROR] Failed during cleanup:', err);
    process.exit(1);
  }
}

purgeDatabaseExceptAdmin();

