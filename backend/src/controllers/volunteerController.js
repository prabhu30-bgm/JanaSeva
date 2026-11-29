import Reservation from '../models/Reservation.js';
import Inventory from '../models/Inventory.js';
import Distribution from '../models/Distribution.js';
import Donation from '../models/Donation.js';
import Activity from '../models/Activity.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import Hub from '../models/Hub.js';
import { successResponse, errorResponse } from '../utils/response.js';
import {
  emitInventoryUpdated,
  emitReservationUpdated,
  emitActivity,
  emitNotification
} from '../sockets/socketManager.js';

export const getDashboard = async (req, res, next) => {
  try {
    const user = req.user;
    const volunteerId = user.volunteerId || user._id.toString();

    // 1. Volunteer Metrics
    const donationsCount = await Donation.countDocuments({
      $or: [{ volunteerId }, { volunteerId: user._id.toString() }]
    });

    const collectionsCount = await Reservation.countDocuments({
      $or: [{ volunteerId }, { userId: user._id }],
      status: 'collected'
    });

    const distAgg = await Distribution.aggregate([
      {
        $match: {
          $or: [{ volunteerId }, { volunteerId: user._id.toString() }]
        }
      },
      {
        $group: {
          _id: null,
          totalDistributions: { $sum: 1 },
          totalUnits: { $sum: '$quantityDistributed' }
        }
      }
    ]);
    const distributionsRecorded = distAgg[0]?.totalDistributions || 0;
    const totalDistributedUnits = distAgg[0]?.totalUnits || 0;

    // Aggregate real accepted donations
    const donAgg = await Donation.aggregate([
      {
        $match: {
          $or: [{ volunteerId }, { volunteerId: user._id.toString() }]
        }
      },
      {
        $group: {
          _id: null,
          totalAccepted: { $sum: '$acceptedQuantity' },
          totalUnits: { $sum: '$quantity' }
        }
      }
    ]);
    const totalDonatedUnits = donAgg[0]?.totalAccepted ?? donAgg[0]?.totalUnits ?? 0;
    const resourcesContributed = totalDistributedUnits + totalDonatedUnits;

    // Real impact category breakdown
    const categoryImpactAgg = await Distribution.aggregate([
      {
        $match: {
          $or: [{ volunteerId }, { volunteerId: user._id.toString() }]
        }
      },
      {
        $group: {
          _id: '$category',
          totalUnits: { $sum: '$quantityDistributed' }
        }
      }
    ]);
    const categoryBreakdown = {};
    for (const item of categoryImpactAgg) {
      if (item._id) categoryBreakdown[item._id] = item.totalUnits;
    }

    // 2. Active reservations
    const activeReservations = await Reservation.find({
      $or: [{ volunteerId }, { userId: user._id }],
      status: { $in: ['confirmed', 'ready', 'pending'] }
    }).sort({ createdAt: -1 });

    // 3. Recent activities
    const recentActivities = await Activity.find({
      $or: [{ volunteerId }, { userId: user._id }]
    })
      .sort({ createdAt: -1 })
      .limit(10);

    return successResponse(res, {
      volunteer: user.toJSON(),
      metrics: {
        resourcesContributed,
        donationsSubmitted: donationsCount,
        collectionsCompleted: collectionsCount,
        distributionsRecorded,
        categoryBreakdown
      },
      activeReservations: activeReservations.map((r) => r.toJSON()),
      recentActivities: recentActivities.map((a) => a.toJSON())
    });
  } catch (err) {
    next(err);
  }
};

export const getReservations = async (req, res, next) => {
  try {
    const user = req.user;
    const volunteerId = user.volunteerId || user._id.toString();
    const { status } = req.query;

    const filter = {
      $or: [{ volunteerId }, { userId: user._id }]
    };

    if (status && status !== 'all') {
      if (status === 'active') {
        filter.status = { $in: ['confirmed', 'ready', 'pending'] };
      } else if (status === 'completed') {
        filter.status = 'collected';
      } else {
        filter.status = status;
      }
    }

    const reservations = await Reservation.find(filter).sort({ createdAt: -1 });
    return successResponse(res, {
      reservations: reservations.map((r) => r.toJSON())
    });
  } catch (err) {
    next(err);
  }
};

export const getReservationById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = req.user;

    const reservation = await Reservation.findOne({
      $or: [
        { reservationId: id },
        { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }
      ]
    });

    if (!reservation) {
      return errorResponse(res, `Reservation ${id} not found.`, 404, 'RESERVATION_NOT_FOUND');
    }

    // Access check: only owner or admin can view
    const isOwner =
      reservation.userId.toString() === user._id.toString() ||
      reservation.volunteerId === user.volunteerId;

    if (!isOwner && user.role !== 'admin' && user.role !== 'super_admin') {
      return errorResponse(res, 'Access denied to this reservation.', 403, 'FORBIDDEN');
    }

    return successResponse(res, { reservation: reservation.toJSON() });
  } catch (err) {
    next(err);
  }
};

export const createReservation = async (req, res, next) => {
  try {
    const user = req.user;
    const { hubId, batchId, quantity, idempotencyKey } = req.body;

    if (user.status === 'suspended') {
      return errorResponse(res, 'Suspended accounts cannot reserve community resources.', 403, 'ACCOUNT_SUSPENDED');
    }

    if (!hubId || !batchId || !quantity || quantity <= 0) {
      return errorResponse(res, 'Valid hubId, batchId, and positive quantity are required.', 400, 'VALIDATION_ERROR');
    }

    const upperBatch = batchId.toUpperCase().trim();
    const upperHub = hubId.toUpperCase().trim();
    const reqQty = parseInt(quantity, 10);

    // Idempotency check
    if (idempotencyKey) {
      const existing = await Reservation.findOne({ idempotencyKey });
      if (existing) {
        return successResponse(res, { reservation: existing.toJSON() }, 'Existing reservation retrieved');
      }
    }

    // Atomic stock lock
    const batch = await Inventory.findOneAndUpdate(
      {
        batchId: upperBatch,
        hubId: upperHub,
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

    if (!batch) {
      return errorResponse(
        res,
        'Requested quantity exceeds current available stock or batch is not found at this hub.',
        400,
        'INSUFFICIENT_STOCK'
      );
    }

    const hub = await Hub.findOne({ hubId: upperHub });
    const reservationId = `RES-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const collectionToken = `PASS-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    const reservation = new Reservation({
      reservationId,
      userId: user._id,
      volunteerId: user.volunteerId || user._id.toString(),
      volunteerName: user.name,
      hubId: upperHub,
      hubName: hub?.name || `${upperHub} Point`,
      batchId: upperBatch,
      itemName: batch.itemName,
      category: batch.category,
      quantity: reqQty,
      unit: batch.unit,
      status: 'confirmed',
      collectionToken,
      qrToken: collectionToken,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      idempotencyKey
    });

    await reservation.save();

    // Create Notification
    const notif = new Notification({
      notificationId: `NOTIF-${Date.now()}`,
      userId: user._id,
      volunteerId: user.volunteerId,
      title: 'Reservation Confirmed',
      message: `Your reservation for ${reqQty} ${batch.unit} of "${batch.itemName}" at ${reservation.hubName} is confirmed. Pass code: ${collectionToken}`,
      type: 'reservation',
      link: `/volunteer/reservations/${reservation.reservationId}`
    });
    await notif.save();

    // Log Activity
    const act = new Activity({
      activityId: `ACT-${Date.now()}`,
      userId: user._id,
      volunteerId: user.volunteerId,
      hubId: upperHub,
      actionType: 'RESERVATION_CREATED',
      description: `Reserved ${reqQty} ${batch.unit} of ${batch.itemName} at ${upperHub}`,
      metadata: { reservationId, batchId: upperBatch, quantity: reqQty }
    });
    await act.save();

    // Real-time broadcasts
    emitInventoryUpdated({ hubId: upperHub, batchId: upperBatch, qtyAvailable: batch.qtyAvailable });
    emitReservationUpdated(user.volunteerId || user._id.toString(), reservation.toJSON());
    emitNotification(user.volunteerId || user._id.toString(), notif.toJSON());
    emitActivity(act.toJSON());

    return successResponse(
      res,
      { reservation: reservation.toJSON() },
      'Reservation confirmed! Present your pass code at the JanaSeva Hub Point kiosk.',
      201
    );
  } catch (err) {
    next(err);
  }
};

export const cancelReservation = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const user = req.user;

    const reservation = await Reservation.findOne({
      $or: [
        { reservationId: id },
        { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }
      ]
    });

    if (!reservation) {
      return errorResponse(res, `Reservation ${id} not found.`, 404, 'RESERVATION_NOT_FOUND');
    }

    // Atomically claim the cancellation: update status from active to cancelled
    const updatedReservation = await Reservation.findOneAndUpdate(
      {
        _id: reservation._id,
        status: { $in: ['pending', 'confirmed', 'ready'] }
      },
      {
        $set: {
          status: 'cancelled',
          cancelledAt: new Date(),
          cancellationReason: reason || 'Cancelled by volunteer'
        }
      },
      { new: true }
    );

    if (!updatedReservation) {
      return errorResponse(
        res,
        `Cannot cancel reservation with status: ${reservation.status}`,
        400,
        'INVALID_STATUS_FOR_CANCELLATION'
      );
    }

    // Atomic return of reserved stock with conditional quantity check
    const batch = await Inventory.findOneAndUpdate(
      {
        batchId: reservation.batchId,
        qtyReserved: { $gte: reservation.quantity }
      },
      {
        $inc: {
          qtyAvailable: reservation.quantity,
          qtyReserved: -reservation.quantity
        }
      },
      { new: true }
    );

    // Log Activity
    const act = new Activity({
      activityId: `ACT-${Date.now()}`,
      userId: user._id,
      volunteerId: user.volunteerId,
      hubId: reservation.hubId,
      actionType: 'RESERVATION_CANCELLED',
      description: `Cancelled reservation ${reservation.reservationId} for ${reservation.itemName}`,
      metadata: { reservationId: reservation.reservationId }
    });
    await act.save();

    // Real-time broadcasts
    if (batch) {
      emitInventoryUpdated({ hubId: reservation.hubId, batchId: reservation.batchId, qtyAvailable: batch.qtyAvailable });
    }
    emitReservationUpdated(user.volunteerId || user._id.toString(), updatedReservation.toJSON());
    emitActivity(act.toJSON());

    return successResponse(
      res,
      { reservation: updatedReservation.toJSON(), releasedStock: reservation.quantity },
      'Reservation cancelled and inventory released back to hub stock.'
    );
  } catch (err) {
    next(err);
  }
};

export const getActivities = async (req, res, next) => {
  try {
    const user = req.user;
    const volunteerId = user.volunteerId || user._id.toString();

    const activities = await Activity.find({
      $or: [{ volunteerId }, { userId: user._id }]
    })
      .sort({ createdAt: -1 })
      .limit(50);

    return successResponse(res, {
      activities: activities.map((a) => a.toJSON())
    });
  } catch (err) {
    next(err);
  }
};

export const getNotifications = async (req, res, next) => {
  try {
    const user = req.user;
    const volunteerId = user.volunteerId || user._id.toString();

    const query = (user.role === 'admin' || user.role === 'super_admin')
      ? {}
      : { $or: [{ volunteerId }, { userId: user._id }] };

    const notifications = await Notification.find(query).sort({ createdAt: -1 });

    return successResponse(res, {
      notifications: notifications.map((n) => n.toJSON())
    });
  } catch (err) {
    next(err);
  }
};

export const markNotificationRead = async (req, res, next) => {
  try {
    const { id } = req.params;
    await Notification.findOneAndUpdate(
      {
        $or: [
          { notificationId: id },
          { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }
        ]
      },
      { isRead: true }
    );
    return successResponse(res, null, 'Notification marked as read');
  } catch (err) {
    next(err);
  }
};

export const getCollectedItems = async (req, res, next) => {
  try {
    const user = req.user;
    const volunteerId = user.volunteerId || user._id.toString();

    const collectedReservations = await Reservation.find({
      $or: [{ volunteerId }, { userId: user._id }],
      status: 'collected'
    }).sort({ collectedAt: -1 });

    // Aggregate distributed quantities for each reservation to calculate remaining balance
    const distAgg = await Distribution.aggregate([
      {
        $match: {
          $or: [{ volunteerId }, { volunteerId: user._id.toString() }]
        }
      },
      {
        $group: {
          _id: '$reservationId',
          totalDistributed: { $sum: '$quantityDistributed' }
        }
      }
    ]);
    const distMap = new Map();
    distAgg.forEach((d) => {
      if (d._id) distMap.set(d._id.toString(), d.totalDistributed);
    });

    return successResponse(res, {
      items: collectedReservations.map((r) => {
        const collectedQuantity = r.quantity || 0;
        const distributedQuantity = distMap.get(r.reservationId) || 0;
        const remainingQuantity = Math.max(0, collectedQuantity - distributedQuantity);

        return {
          id: r.reservationId,
          reservationId: r.reservationId,
          hubId: r.hubId,
          hubName: r.hubName,
          category: r.category,
          itemName: r.itemName,
          itemDescription: r.itemName,
          collectionReference: r.collectionToken || r.reservationId,
          quantity: r.quantity,
          unit: r.unit,
          collectedQuantity,
          distributedQuantity,
          remainingQuantity,
          collectedAt: r.collectedAt
        };
      })
    });
  } catch (err) {
    next(err);
  }
};

export const getDistributions = async (req, res, next) => {
  try {
    const user = req.user;
    const volunteerId = user.volunteerId || user._id.toString();

    const query = (user.role === 'admin' || user.role === 'super_admin')
      ? {}
      : { $or: [{ volunteerId }, { volunteerId: user._id.toString() }] };

    const distributions = await Distribution.find(query).sort({ distributedAt: -1 });

    return successResponse(res, {
      distributions: distributions.map((d) => d.toJSON())
    });
  } catch (err) {
    next(err);
  }
};

export const getDistributionById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const distribution = await Distribution.findOne({
      $or: [
        { distributionId: id },
        { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }
      ]
    });

    if (!distribution) {
      return errorResponse(res, `Distribution ${id} not found.`, 404, 'DISTRIBUTION_NOT_FOUND');
    }

    return successResponse(res, { distribution: distribution.toJSON() });
  } catch (err) {
    next(err);
  }
};

export const recordDistribution = async (req, res, next) => {
  try {
    const user = req.user;
    if (user.status === 'suspended') {
      return errorResponse(res, 'Suspended accounts cannot record community distributions.', 403, 'ACCOUNT_SUSPENDED');
    }
    const key = req.headers['idempotency-key'] || req.body?.idempotencyKey;
    const { reservationId, quantityDistributed, notes, location } = req.body;

    if (!reservationId || quantityDistributed === undefined || quantityDistributed === null) {
      return errorResponse(res, 'reservationId and quantityDistributed are required.', 400, 'VALIDATION_ERROR');
    }

    const distQty = parseInt(quantityDistributed, 10);
    if (isNaN(distQty) || distQty <= 0) {
      return errorResponse(res, 'quantityDistributed must be a positive integer of at least 1.', 400, 'VALIDATION_ERROR');
    }

    if (key) {
      const existing = await Distribution.findOne({ idempotencyKey: key });
      if (existing) {
        return successResponse(res, { distribution: existing.toJSON(), idempotentReplay: true }, 'Distribution already recorded');
      }
    }

    // 1. Verify reservation existence
    const reservation = await Reservation.findOne({
      $or: [
        { reservationId },
        { _id: reservationId.match(/^[0-9a-fA-F]{24}$/) ? reservationId : null }
      ]
    });

    if (!reservation) {
      return errorResponse(res, `Reservation ${reservationId} not found.`, 404, 'RESERVATION_NOT_FOUND');
    }

    // 2. Verify ownership (the item belongs to this volunteer)
    const isOwner =
      reservation.userId?.toString() === user._id.toString() ||
      reservation.volunteerId === user.volunteerId;

    if (!isOwner) {
      return errorResponse(res, 'Access denied: this collected resource does not belong to your account.', 403, 'FORBIDDEN');
    }

    // 3. Verify status is collected
    if (reservation.status !== 'collected') {
      return errorResponse(
        res,
        `Cannot record distribution: resource status is '${reservation.status}' (must be 'collected').`,
        400,
        'INVALID_RESERVATION_STATUS'
      );
    }

    // 4. Verify distribution does not exceed collected quantity minus already distributed
    const prevDistAgg = await Distribution.aggregate([
      { $match: { reservationId: reservation.reservationId } },
      { $group: { _id: null, totalDistributed: { $sum: '$quantityDistributed' } } }
    ]);
    const alreadyDistributed = prevDistAgg[0]?.totalDistributed || 0;
    const remainingAvailable = reservation.quantity - alreadyDistributed;

    if (distQty > remainingAvailable) {
      return errorResponse(
        res,
        `Cannot distribute ${distQty} ${reservation.unit}. Only ${remainingAvailable} ${reservation.unit} remaining from this collected batch.`,
        400,
        'EXCEEDS_REMAINING_QUANTITY'
      );
    }

    // 5. Create Distribution record (NEVER touches Hub inventory)
    const distributionId = `DIST-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const distribution = new Distribution({
      distributionId,
      volunteerId: user.volunteerId || user._id.toString(),
      volunteerName: user.name,
      reservationId: reservation.reservationId,
      hubId: reservation.hubId,
      category: reservation.category || 'general',
      itemName: reservation.itemName,
      quantityDistributed: distQty,
      unit: reservation.unit || 'units',
      location: location || 'Community Shelter Area',
      notes: notes || '',
      idempotencyKey: key
    });

    await distribution.save();

    // Reward volunteer points
    await User.findByIdAndUpdate(user._id, { $inc: { points: 15 } });

    // Activity log
    const act = new Activity({
      activityId: `ACT-${Date.now()}`,
      userId: user._id,
      volunteerId: user.volunteerId,
      hubId: distribution.hubId,
      actionType: 'DISTRIBUTION_RECORDED',
      description: `Distributed ${distQty} ${distribution.unit} of ${distribution.itemName} to community`,
      metadata: { distributionId, reservationId: reservation.reservationId }
    });
    await act.save();

    emitActivity(act.toJSON());

    return successResponse(
      res,
      {
        distribution: distribution.toJSON(),
        updatedReservation: {
          reservationId: reservation.reservationId,
          collectedQuantity: reservation.quantity,
          distributedQuantity: alreadyDistributed + distQty,
          remainingQuantity: remainingAvailable - distQty
        }
      },
      'Community distribution recorded successfully! Thank you for serving your community.',
      201
    );
  } catch (err) {
    next(err);
  }
};

