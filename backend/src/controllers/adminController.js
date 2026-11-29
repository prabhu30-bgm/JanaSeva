import User from '../models/User.js';
import Hub from '../models/Hub.js';
import Inventory from '../models/Inventory.js';
import Distribution from '../models/Distribution.js';
import Reservation from '../models/Reservation.js';
import Donation from '../models/Donation.js';
import Activity from '../models/Activity.js';
import { successResponse, errorResponse } from '../utils/response.js';

export const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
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

    if (!status) {
      return errorResponse(res, 'Status is required.', 400, 'VALIDATION_ERROR');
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
      activityId: `ACT-${Date.now()}`,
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

    const user = await User.findOneAndDelete({
      $or: [
        { _id: userId.match(/^[0-9a-fA-F]{24}$/) ? userId : null },
        { volunteerId: userId }
      ]
    });

    if (!user) {
      return errorResponse(res, `User ${userId} not found.`, 404, 'USER_NOT_FOUND');
    }

    return successResponse(res, null, `User ${user.name} deleted successfully`);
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
      User.countDocuments(),
      User.countDocuments({ role: 'volunteer' }),
      Hub.countDocuments({ operatingStatus: 'active' }),
      Inventory.countDocuments(),
      Reservation.countDocuments(),
      Distribution.countDocuments(),
      Donation.countDocuments()
    ]);

    // Aggregate real category breakdown from distributions & inventory
    const categoryTotals = {
      food: 0,
      cloth: 0,
      books: 0,
      other: 0
    };

    const distCategoryAgg = await Distribution.aggregate([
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

    // Fallback to inventory totals if distributions are low
    const invCategoryAgg = await Inventory.aggregate([
      {
        $group: {
          _id: '$category',
          totalUnits: { $sum: '$qtyTotal' }
        }
      }
    ]);

    invCategoryAgg.forEach((item) => {
      const key = (item._id || '').toLowerCase();
      if (key.includes('food') && categoryTotals.food === 0) categoryTotals.food = item.totalUnits;
      else if (key.includes('cloth') && categoryTotals.cloth === 0) categoryTotals.cloth = item.totalUnits;
      else if (key.includes('book') && categoryTotals.books === 0) categoryTotals.books = item.totalUnits;
      else if (categoryTotals.other === 0) categoryTotals.other = item.totalUnits;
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
        categoryTotals
      }
    });
  } catch (err) {
    next(err);
  }
};

