import User from '../models/User.js';
import Hub from '../models/Hub.js';
import Inventory from '../models/Inventory.js';
import Distribution from '../models/Distribution.js';
import Reservation from '../models/Reservation.js';
import Donation from '../models/Donation.js';
import Activity from '../models/Activity.js';
import Setting from '../models/Setting.js';
import { successResponse, errorResponse } from '../utils/response.js';
import { generateCryptoId, parseStrictPositiveInt } from '../utils/validators.js';
import { emitInventoryUpdated, emitActivity } from '../sockets/socketManager.js';

const ALLOWED_USER_STATUSES = ['active', 'pending', 'suspended', 'inactive'];

export const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find({ isContactVerified: true }).sort({ createdAt: -1 });
    return successResponse(res, {
      users: users.map((u) => u.toJSON())
    });
  } catch (err) {
    next(err);
  }
};

export const updateUserStatus = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { status, reason } = req.body;

    if (!status || !ALLOWED_USER_STATUSES.includes(status)) {
      return errorResponse(
        res,
        `Invalid status '${status}'. Allowed statuses: ${ALLOWED_USER_STATUSES.join(', ')}.`,
        400,
        'INVALID_STATUS'
      );
    }

    const user = await User.findOne({
      $or: [
        { _id: userId.match(/^[0-9a-fA-F]{24}$/) ? userId : null },
        { volunteerId: userId }
      ]
    });

    if (!user) {
      return errorResponse(res, `User ${userId} not found.`, 404, 'USER_NOT_FOUND');
    }

    user.status = status;
    if (status === 'active') {
      user.isContactVerified = true;
    }
    await user.save();

    // Log Activity
    const act = new Activity({
      activityId: generateCryptoId('ACT'),
      userId: user._id,
      volunteerId: user.volunteerId,
      actionType: 'USER_STATUS_UPDATED',
      description: `User ${user.name} status updated to ${status}. Reason: ${reason || 'Admin action'}`
    });
    await act.save();

    return successResponse(res, { user: user.toJSON() }, `User status updated to ${status}`);
  } catch (err) {
    next(err);
  }
};

export const deleteUser = async (req, res, next) => {
  try {
    const { userId } = req.params;

    const existingUser = await User.findOne({
      $or: [
        { _id: userId.match(/^[0-9a-fA-F]{24}$/) ? userId : null },
        { volunteerId: userId }
      ]
    });

    if (!existingUser) {
      return errorResponse(res, `User ${userId} not found.`, 404, 'USER_NOT_FOUND');
    }

    const idFilter = existingUser.volunteerId
      ? [{ userId: existingUser._id }, { volunteerId: existingUser.volunteerId }, { volunteerId: existingUser._id.toString() }]
      : [{ userId: existingUser._id }, { volunteerId: existingUser._id.toString() }];

    const [resCount, distCount, donCount, actCount] = await Promise.all([
      Reservation.countDocuments({ $or: idFilter }),
      Distribution.countDocuments({ $or: idFilter }),
      Donation.countDocuments({ $or: idFilter }),
      Activity.countDocuments({ $or: idFilter })
    ]);

    if (resCount > 0 || distCount > 0 || donCount > 0 || actCount > 0) {
      return errorResponse(
        res,
        `Cannot delete user "${existingUser.name}": related operational or audit records exist (Reservations: ${resCount}, Distributions: ${distCount}, Donations: ${donCount}, Activities: ${actCount}). Suspend or deactivate the account instead.`,
        409,
        'USER_HAS_RELATED_RECORDS'
      );
    }

    await User.deleteOne({ _id: existingUser._id });
    return successResponse(res, null, `User ${existingUser.name} deleted successfully`);
  } catch (err) {
    next(err);
  }
};

export const getAllDistributions = async (req, res, next) => {
  try {
    const distributions = await Distribution.find().sort({ distributedAt: -1 });
    return successResponse(res, {
      distributions: distributions.map((d) => d.toJSON())
    });
  } catch (err) {
    next(err);
  }
};

export const getAdminAnalytics = async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalVolunteers,
      totalHubs,
      totalInventoryItems,
      totalReservations,
      totalDistributions,
      totalDonations
    ] = await Promise.all([
      User.countDocuments({ isContactVerified: true }),
      User.countDocuments({ role: 'volunteer', isContactVerified: true }),
      Hub.countDocuments({ operatingStatus: 'active' }),
      Inventory.countDocuments(),
      Reservation.countDocuments(),
      Distribution.countDocuments({ status: { $ne: 'cancelled' } }),
      Donation.countDocuments()
    ]);

    // Real distributed category totals (never mix inventory stock into distributed counts)
    const categoryTotals = {
      food: 0,
      cloth: 0,
      books: 0,
      other: 0
    };

    const distCategoryAgg = await Distribution.aggregate([
      {
        $match: {
          $or: [{ status: 'completed' }, { status: { $exists: false } }]
        }
      },
      {
        $group: {
          _id: '$category',
          totalUnits: { $sum: '$quantityDistributed' }
        }
      }
    ]);

    distCategoryAgg.forEach((item) => {
      const key = (item._id || '').toLowerCase();
      if (key.includes('food')) categoryTotals.food += item.totalUnits;
      else if (key.includes('cloth')) categoryTotals.cloth += item.totalUnits;
      else if (key.includes('book')) categoryTotals.books += item.totalUnits;
      else categoryTotals.other += item.totalUnits;
    });

    // Separate available inventory breakdown
    const inventoryCategoryTotals = {
      food: 0,
      cloth: 0,
      books: 0,
      other: 0
    };
    const invCategoryAgg = await Inventory.aggregate([
      { $match: { qtyAvailable: { $gt: 0 } } },
      {
        $group: {
          _id: '$category',
          totalUnits: { $sum: '$qtyAvailable' }
        }
      }
    ]);

    invCategoryAgg.forEach((item) => {
      const key = (item._id || '').toLowerCase();
      if (key.includes('food')) inventoryCategoryTotals.food += item.totalUnits;
      else if (key.includes('cloth')) inventoryCategoryTotals.cloth += item.totalUnits;
      else if (key.includes('book')) inventoryCategoryTotals.books += item.totalUnits;
      else inventoryCategoryTotals.other += item.totalUnits;
    });

    return successResponse(res, {
      analytics: {
        totalUsers,
        totalVolunteers,
        totalHubs,
        totalInventoryItems,
        totalReservations,
        totalDistributions,
        totalDonations,
        categoryTotals,
        inventoryCategoryTotals
      }
    });
  } catch (err) {
    next(err);
  }
};

export const createInventoryBatch = async (req, res, next) => {
  try {
    const { category, itemName, description, hubId, quantity, unit, expiryDate } = req.body;

    if (!category || !itemName || !hubId || quantity === undefined || quantity === null) {
      return errorResponse(res, 'Category, itemName, hubId, and quantity are required.', 400, 'VALIDATION_ERROR');
    }

    const rawCat = category.toLowerCase().trim();
    const normCat = rawCat === 'clothing' || rawCat === 'clothes' ? 'cloth' : rawCat;
    const ALLOWED_CATS = ['food', 'cloth', 'books', 'other'];
    if (!ALLOWED_CATS.includes(normCat)) {
      return errorResponse(res, `Invalid category '${category}'.`, 400, 'INVALID_CATEGORY');
    }

    const qty = parseStrictPositiveInt(quantity, { min: 1, max: 50000 });
    if (qty === null) {
      return errorResponse(res, 'Quantity must be a strict positive integer.', 400, 'INVALID_QUANTITY');
    }

    const upperHub = hubId.toUpperCase().trim();
    const hub = await Hub.findOne({ hubId: upperHub });
    if (!hub) {
      return errorResponse(res, `Hub ${upperHub} does not exist.`, 404, 'HUB_NOT_FOUND');
    }

    const batchId = generateCryptoId(`B-${upperHub}-${normCat.substring(0, 3).toUpperCase()}`, 4);
    const batch = new Inventory({
      batchId,
      hubId: upperHub,
      category: normCat,
      itemName: itemName.trim(),
      description: (description || `${itemName.trim()} added by admin at ${hub.name}`).trim(),
      qtyTotal: qty,
      qtyAvailable: qty,
      qtyReserved: 0,
      qtyDistributed: 0,
      unit: (unit || 'units').trim(),
      expiryDate: expiryDate ? new Date(expiryDate) : null,
      status: 'available'
    });
    await batch.save();

    const act = new Activity({
      activityId: generateCryptoId('ACT'),
      userId: req.user._id,
      volunteerId: req.user.volunteerId,
      hubId: upperHub,
      actionType: 'INVENTORY_ADDED',
      description: `Admin added ${qty} ${batch.unit} of ${batch.itemName} at ${upperHub}`,
      metadata: { batchId, quantity: qty }
    });
    await act.save();

    emitInventoryUpdated({ hubId: upperHub, batchId, category: normCat, qtyAvailable: qty });
    emitActivity(act.toJSON());

    return successResponse(res, { batch: batch.toJSON() }, 'Resource batch added to hub inventory.', 201);
  } catch (err) {
    next(err);
  }
};

export const updateInventoryBatch = async (req, res, next) => {
  try {
    const { batchId } = req.params;
    const { quantity, itemName, description } = req.body;

    if (quantity === undefined || quantity === null) {
      return errorResponse(res, 'Quantity is required.', 400, 'VALIDATION_ERROR');
    }

    const qty = parseStrictPositiveInt(quantity, { min: 0, max: 50000 });
    if (qty === null) {
      return errorResponse(res, 'Quantity must be a strict non-negative integer.', 400, 'INVALID_QUANTITY');
    }

    const upperBatch = batchId.toUpperCase().trim();
    const batch = await Inventory.findOne({ batchId: upperBatch });
    if (!batch) {
      return errorResponse(res, `Inventory batch ${batchId} not found.`, 404, 'BATCH_NOT_FOUND');
    }

    batch.qtyAvailable = qty;
    batch.qtyTotal = Math.max(batch.qtyTotal || 0, qty + (batch.qtyReserved || 0) + (batch.qtyDistributed || 0));
    if (itemName) batch.itemName = itemName.trim();
    if (description !== undefined) batch.description = description.trim();
    batch.status = qty === 0 && (batch.qtyReserved || 0) === 0 ? 'depleted' : 'available';
    await batch.save();

    emitInventoryUpdated({ hubId: batch.hubId, batchId: batch.batchId, category: batch.category, qtyAvailable: qty });

    return successResponse(res, { batch: batch.toJSON() }, 'Inventory batch updated successfully.');
  } catch (err) {
    next(err);
  }
};

export const getPlatformSettings = async (req, res, next) => {
  try {
    let settings = await Setting.findOne({ key: 'platform_config' });
    if (!settings) {
      settings = await Setting.create({ key: 'platform_config' });
    }
    return successResponse(res, { settings: settings.toJSON() });
  } catch (err) {
    next(err);
  }
};

export const updatePlatformSettings = async (req, res, next) => {
  try {
    const allowedFields = [
      'geofenceRadiusKm',
      'maxActiveReservations',
      'reservationHoldHours',
      'otpExpiryMinutes',
      'openHours',
      'closeHours',
      'maintenanceMode',
      'publicStatsEnabled',
      'socketSyncEnabled'
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const settings = await Setting.findOneAndUpdate(
      { key: 'platform_config' },
      { $set: updates },
      { upsert: true, new: true, runValidators: true }
    );

    const act = new Activity({
      activityId: generateCryptoId('ACT'),
      userId: req.user._id,
      volunteerId: req.user.volunteerId,
      actionType: 'SETTINGS_UPDATED',
      description: 'Administrator updated platform governance configuration.'
    });
    await act.save();

    return successResponse(res, { settings: settings.toJSON() }, 'Platform configuration saved successfully.');
  } catch (err) {
    next(err);
  }
};
