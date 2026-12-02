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
import {
  calculateHoldExpiresAt,
  releaseExpiredReservations
} from '../services/reservationService.js';
import { runWithTransaction } from '../utils/dbTransaction.js';
import { parseStrictPositiveInt, generateCryptoId, generatePassCode } from '../utils/validators.js';

function isAdminUser(user) {
  return user?.role === 'admin' || user?.role === 'super_admin';
}

function isOwnerUser(doc, user) {
  if (!doc || !user) return false;
  return (
    (doc.userId && doc.userId.toString() === user._id.toString()) ||
    (doc.volunteerId && (doc.volunteerId === user.volunteerId || doc.volunteerId === user._id.toString()))
  );
}

export const getDashboard = async (req, res, next) => {
  try {
    const user = req.user;
    const volunteerId = user.volunteerId || user._id.toString();
    const userMatch = [{ userId: user._id }, { volunteerId }, { volunteerId: user._id.toString() }];

    // 1. Volunteer Metrics (only accepted/completed records)
    const donationsCount = await Donation.countDocuments({
      $or: userMatch,
      status: { $in: ['accepted', 'partially_accepted'] }
    });

    const collectionsCount = await Reservation.countDocuments({
      $or: [{ volunteerId }, { userId: user._id }],
      status: 'collected'
    });

    const distAgg = await Distribution.aggregate([
      {
        $match: {
          status: { $ne: 'cancelled' },
          $or: userMatch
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

    // Aggregate ONLY accepted donation quantities (exclude rejected donations and never fall back to raw quantity)
    const donAgg = await Donation.aggregate([
      {
        $match: {
          status: { $in: ['accepted', 'partially_accepted'] },
          $or: userMatch
        }
      },
      {
        $group: {
          _id: null,
          totalAccepted: { $sum: '$acceptedQuantity' }
        }
      }
    ]);
    const totalDonatedUnits = donAgg[0]?.totalAccepted || 0;
    const resourcesContributed = totalDistributedUnits + totalDonatedUnits;

    // Real impact category breakdown
    const categoryImpactAgg = await Distribution.aggregate([
      {
        $match: {
          status: { $ne: 'cancelled' },
          $or: userMatch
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
    await releaseExpiredReservations();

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

    if (!isOwnerUser(reservation, user) && !isAdminUser(user)) {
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
    const key = req.headers['idempotency-key'] || idempotencyKey || null;

    if (user.status === 'suspended') {
      return errorResponse(res, 'Suspended accounts cannot reserve community resources.', 403, 'ACCOUNT_SUSPENDED');
    }

    if (!hubId || !batchId || quantity === undefined || quantity === null) {
      return errorResponse(res, 'Valid hubId, batchId, and positive integer quantity are required.', 400, 'VALIDATION_ERROR');
    }

    const reqQty = parseStrictPositiveInt(quantity, { min: 1, max: 1000 });
    if (reqQty === null) {
      return errorResponse(
        res,
        'Quantity must be a strict whole positive integer (between 1 and 1000).',
        400,
        'INVALID_QUANTITY'
      );
    }

    const upperBatch = batchId.toUpperCase().trim();
    const upperHub = hubId.toUpperCase().trim();

    // Scoped idempotency check (strictly tied to authenticated user)
    if (key) {
      const existing = await Reservation.findOne({ userId: user._id, idempotencyKey: key });
      if (existing) {
        return successResponse(res, { reservation: existing.toJSON(), idempotentReplay: true }, 'Existing reservation retrieved');
      }
    }

    const hub = await Hub.findOne({ hubId: upperHub });
    const reservationId = generateCryptoId('RES');
    const collectionToken = generatePassCode('PASS');

    const { batch, reservation, notif, act } = await runWithTransaction(async (session, registerCompensation) => {
      const findOpts = session ? { new: true, session } : { new: true };
      const saveOpts = session ? { session } : {};

      // 1. Atomic stock lock scoped to hubId + batchId
      const lockedBatch = await Inventory.findOneAndUpdate(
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
        findOpts
      );

      if (!lockedBatch) {
        const err = new Error('Requested quantity exceeds current available stock or batch is not found at this hub.');
        err.statusCode = 400;
        err.code = 'INSUFFICIENT_STOCK';
        throw err;
      }

      registerCompensation(async () => {
        await Inventory.findOneAndUpdate(
          { batchId: upperBatch, hubId: upperHub },
          {
            $inc: {
              qtyAvailable: reqQty,
              qtyReserved: -reqQty
            }
          }
        );
      });

      const expiresAt = calculateHoldExpiresAt(lockedBatch.category, req.body.durationMinutes);

      // 2. Persist reservation
      const newRes = new Reservation({
        reservationId,
        userId: user._id,
        volunteerId: user.volunteerId || user._id.toString(),
        volunteerName: user.name,
        hubId: upperHub,
        hubName: hub?.name || `${upperHub} Point`,
        batchId: upperBatch,
        itemName: lockedBatch.itemName,
        category: lockedBatch.category,
        quantity: reqQty,
        distributedQuantity: 0,
        unit: lockedBatch.unit,
        status: 'confirmed',
        collectionToken,
        qrToken: collectionToken,
        expiresAt,
        idempotencyKey: key
      });
      await newRes.save(saveOpts);

      registerCompensation(async () => {
        await Reservation.deleteOne({ _id: newRes._id });
      });

      // 3. Create Notification & Activity inside transaction
      const newNotif = new Notification({
        notificationId: generateCryptoId('NOTIF'),
        userId: user._id,
        volunteerId: user.volunteerId,
        title: 'Reservation Confirmed',
        message: `Your reservation for ${reqQty} ${lockedBatch.unit} of "${lockedBatch.itemName}" at ${newRes.hubName} is confirmed. Pass code: ${collectionToken}`,
        type: 'reservation',
        link: `/reservations`
      });
      await newNotif.save(saveOpts);

      const newAct = new Activity({
        activityId: generateCryptoId('ACT'),
        userId: user._id,
        volunteerId: user.volunteerId,
        hubId: upperHub,
        actionType: 'RESERVATION_CREATED',
        description: `Reserved ${reqQty} ${lockedBatch.unit} of ${lockedBatch.itemName} at ${upperHub}`,
        metadata: { reservationId, batchId: upperBatch, quantity: reqQty }
      });
      await newAct.save(saveOpts);

      return { batch: lockedBatch, reservation: newRes, notif: newNotif, act: newAct };
    });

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
    // Handle concurrent duplicate idempotency race via unique index (userId + idempotencyKey)
    const key = req.headers['idempotency-key'] || req.body?.idempotencyKey;
    if (err?.code === 11000 && key) {
      const existing = await Reservation.findOne({ userId: req.user._id, idempotencyKey: key });
      if (existing) {
        return successResponse(res, { reservation: existing.toJSON(), idempotentReplay: true }, 'Existing reservation retrieved');
      }
    }
    if (err.statusCode) {
      return errorResponse(res, err.message, err.statusCode, err.code || 'RESERVATION_ERROR');
    }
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

    // Strict ownership verification
    if (!isOwnerUser(reservation, user) && !isAdminUser(user)) {
      return errorResponse(res, 'Access denied: you can only cancel your own reservations.', 403, 'FORBIDDEN');
    }

    const { updatedReservation, batch, act } = await runWithTransaction(async (session, registerCompensation) => {
      const findOpts = session ? { new: true, session } : { new: true };
      const saveOpts = session ? { session } : {};

      // 1. Atomically transition status from active to cancelled
      const cancelled = await Reservation.findOneAndUpdate(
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
        findOpts
      );

      if (!cancelled) {
        const err = new Error(`Cannot cancel reservation with status: ${reservation.status}`);
        err.statusCode = 400;
        err.code = 'INVALID_STATUS_FOR_CANCELLATION';
        throw err;
      }

      registerCompensation(async () => {
        await Reservation.findByIdAndUpdate(reservation._id, {
          $set: {
            status: reservation.status,
            cancelledAt: null,
            cancellationReason: reservation.cancellationReason || null
          }
        });
      });

      // 2. Atomic return of reserved stock scoped strictly to hubId + batchId
      const restoredBatch = await Inventory.findOneAndUpdate(
        {
          batchId: reservation.batchId,
          hubId: reservation.hubId,
          qtyReserved: { $gte: reservation.quantity }
        },
        {
          $inc: {
            qtyAvailable: reservation.quantity,
            qtyReserved: -reservation.quantity
          }
        },
        findOpts
      );

      if (!restoredBatch) {
        const err = new Error('Could not restore reserved inventory during cancellation.');
        err.statusCode = 500;
        err.code = 'INVENTORY_RESTORE_FAILED';
        throw err;
      }

      registerCompensation(async () => {
        await Inventory.findOneAndUpdate(
          { batchId: reservation.batchId, hubId: reservation.hubId },
          {
            $inc: {
              qtyAvailable: -reservation.quantity,
              qtyReserved: reservation.quantity
            }
          }
        );
      });

      // 3. Log Activity
      const newAct = new Activity({
        activityId: generateCryptoId('ACT'),
        userId: user._id,
        volunteerId: user.volunteerId,
        hubId: reservation.hubId,
        actionType: 'RESERVATION_CANCELLED',
        description: `Cancelled reservation ${reservation.reservationId} for ${reservation.itemName}`,
        metadata: { reservationId: reservation.reservationId }
      });
      await newAct.save(saveOpts);

      return { updatedReservation: cancelled, batch: restoredBatch, act: newAct };
    });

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
    if (err.statusCode) {
      return errorResponse(res, err.message, err.statusCode, err.code || 'CANCELLATION_ERROR');
    }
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

    const query = isAdminUser(user)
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
    const user = req.user;
    const volunteerId = user.volunteerId || user._id.toString();

    const idFilter = {
      $or: [
        { notificationId: id },
        { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }
      ]
    };

    const ownershipFilter = isAdminUser(user)
      ? idFilter
      : {
          $and: [
            idFilter,
            { $or: [{ userId: user._id }, { volunteerId }] }
          ]
        };

    const updated = await Notification.findOneAndUpdate(
      ownershipFilter,
      { isRead: true },
      { new: true }
    );

    if (!updated) {
      return errorResponse(res, 'Notification not found or access denied.', 404, 'NOTIFICATION_NOT_FOUND');
    }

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

    // Look up real descriptions from Inventory batches
    const batchIds = [...new Set(collectedReservations.map((r) => r.batchId).filter(Boolean))];
    const batchDocs = batchIds.length > 0 ? await Inventory.find({ batchId: { $in: batchIds } }).select('batchId description') : [];
    const batchDescMap = new Map(batchDocs.map((b) => [b.batchId, b.description]));

    // Aggregate distributed quantities for each reservation
    const distAgg = await Distribution.aggregate([
      {
        $match: {
          status: { $ne: 'cancelled' },
          $or: [{ userId: user._id }, { volunteerId }, { volunteerId: user._id.toString() }]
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
        const aggDist = distMap.get(r.reservationId) || 0;
        const distributedQuantity = Math.max(r.distributedQuantity || 0, aggDist);
        const remainingQuantity = Math.max(0, collectedQuantity - distributedQuantity);

        return {
          id: r.reservationId,
          reservationId: r.reservationId,
          hubId: r.hubId,
          hubName: r.hubName,
          category: r.category,
          itemName: r.itemName,
          itemDescription: batchDescMap.get(r.batchId) || `${r.itemName} (${r.hubName || r.hubId})`,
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

    const query = isAdminUser(user)
      ? {}
      : { $or: [{ userId: user._id }, { volunteerId }, { volunteerId: user._id.toString() }] };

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
    const user = req.user;

    const distribution = await Distribution.findOne({
      $or: [
        { distributionId: id },
        { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }
      ]
    });

    if (!distribution) {
      return errorResponse(res, `Distribution ${id} not found.`, 404, 'DISTRIBUTION_NOT_FOUND');
    }

    // Strict ownership / admin authorization check
    if (!isOwnerUser(distribution, user) && !isAdminUser(user)) {
      return errorResponse(res, 'Access denied to this distribution record.', 403, 'FORBIDDEN');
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
    const key = req.headers['idempotency-key'] || req.body?.idempotencyKey || null;
    const { reservationId, quantityDistributed, notes, location } = req.body;

    if (!reservationId || quantityDistributed === undefined || quantityDistributed === null) {
      return errorResponse(res, 'reservationId and quantityDistributed are required.', 400, 'VALIDATION_ERROR');
    }

    const distQty = parseStrictPositiveInt(quantityDistributed, { min: 1, max: 5000 });
    if (distQty === null) {
      return errorResponse(res, 'quantityDistributed must be a strict positive integer of at least 1.', 400, 'INVALID_QUANTITY');
    }

    if (key) {
      const existing = await Distribution.findOne({ userId: user._id, idempotencyKey: key });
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

    // 2. Verify ownership
    if (!isOwnerUser(reservation, user)) {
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

    // Sync any pre-existing legacy distributions if reservation.distributedQuantity was unset
    const prevDistAgg = await Distribution.aggregate([
      { $match: { reservationId: reservation.reservationId, status: { $ne: 'cancelled' } } },
      { $group: { _id: null, totalDistributed: { $sum: '$quantityDistributed' } } }
    ]);
    const legacyAggTotal = prevDistAgg[0]?.totalDistributed || 0;
    if ((reservation.distributedQuantity || 0) < legacyAggTotal) {
      await Reservation.updateOne(
        { _id: reservation._id, distributedQuantity: reservation.distributedQuantity || 0 },
        { $set: { distributedQuantity: legacyAggTotal } }
      );
    }

    const distributionId = generateCryptoId('DIST');

    const { updatedRes, distribution, act } = await runWithTransaction(async (session, registerCompensation) => {
      const findOpts = session ? { new: true, session } : { new: true };
      const saveOpts = session ? { session } : {};

      // 4. Concurrency-safe atomic capacity claim on Reservation
      const claimedRes = await Reservation.findOneAndUpdate(
        {
          _id: reservation._id,
          status: 'collected',
          $expr: {
            $gte: [{ $subtract: ['$quantity', { $ifNull: ['$distributedQuantity', 0] }] }, distQty]
          }
        },
        {
          $inc: { distributedQuantity: distQty }
        },
        findOpts
      );

      if (!claimedRes) {
        const currentRes = await Reservation.findById(reservation._id);
        const remaining = Math.max(0, (currentRes?.quantity || 0) - (currentRes?.distributedQuantity || 0));
        const err = new Error(`Cannot distribute ${distQty} ${reservation.unit}. Only ${remaining} ${reservation.unit} remaining from this collected batch.`);
        err.statusCode = 400;
        err.code = 'EXCEEDS_REMAINING_QUANTITY';
        throw err;
      }

      registerCompensation(async () => {
        await Reservation.findByIdAndUpdate(reservation._id, {
          $inc: { distributedQuantity: -distQty }
        });
      });

      // 5. Persist Distribution record
      const newDist = new Distribution({
        distributionId,
        userId: user._id,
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
        status: 'completed',
        idempotencyKey: key
      });
      await newDist.save(saveOpts);

      registerCompensation(async () => {
        await Distribution.deleteOne({ _id: newDist._id });
      });

      // 6. Reward volunteer points
      await User.findByIdAndUpdate(
        user._id,
        { $inc: { points: 15 } },
        session ? { session } : {}
      );

      // 7. Activity log
      const newAct = new Activity({
        activityId: generateCryptoId('ACT'),
        userId: user._id,
        volunteerId: user.volunteerId,
        hubId: newDist.hubId,
        actionType: 'DISTRIBUTION_RECORDED',
        description: `Distributed ${distQty} ${newDist.unit} of ${newDist.itemName} to community`,
        metadata: { distributionId, reservationId: reservation.reservationId }
      });
      await newAct.save(saveOpts);

      return { updatedRes: claimedRes, distribution: newDist, act: newAct };
    });

    emitActivity(act.toJSON());

    return successResponse(
      res,
      {
        distribution: distribution.toJSON(),
        updatedReservation: {
          reservationId: reservation.reservationId,
          collectedQuantity: reservation.quantity,
          distributedQuantity: updatedRes.distributedQuantity,
          remainingQuantity: Math.max(0, reservation.quantity - updatedRes.distributedQuantity)
        }
      },
      'Community distribution recorded successfully! Thank you for serving your community.',
      201
    );
  } catch (err) {
    const key = req.headers['idempotency-key'] || req.body?.idempotencyKey;
    if (err?.code === 11000 && key) {
      const existing = await Distribution.findOne({ userId: req.user._id, idempotencyKey: key });
      if (existing) {
        return successResponse(res, { distribution: existing.toJSON(), idempotentReplay: true }, 'Distribution already recorded');
      }
    }
    if (err.statusCode) {
      return errorResponse(res, err.message, err.statusCode, err.code || 'DISTRIBUTION_ERROR');
    }
    next(err);
  }
};
