import Reservation from '../models/Reservation.js';
import Inventory from '../models/Inventory.js';
import Donation from '../models/Donation.js';
import Activity from '../models/Activity.js';
import User from '../models/User.js';
import Hub from '../models/Hub.js';
import { successResponse, errorResponse } from '../utils/response.js';
import {
  emitInventoryUpdated,
  emitReservationUpdated,
  emitActivity
} from '../sockets/socketManager.js';

export const getActiveCollectionSession = async (req, res, next) => {
  try {
    const { hubId, userId } = req.params;
    const upperHub = hubId.toUpperCase();

    const reservation = await Reservation.findOne({
      hubId: upperHub,
      $or: [
        { userId: userId.match(/^[0-9a-fA-F]{24}$/) ? userId : null },
        { volunteerId: userId }
      ],
      status: { $in: ['confirmed', 'ready'] },
      expiresAt: { $gt: new Date() }
    }).sort({ createdAt: -1 });

    return successResponse(res, {
      reservation: reservation ? reservation.toJSON() : null
    });
  } catch (err) {
    next(err);
  }
};

export const verifyCollectionPass = async (req, res, next) => {
  try {
    const { hubId } = req.params;
    const { passPayload, volunteerId } = req.body;

    if (!passPayload) {
      return errorResponse(res, 'Pass code or QR payload is required.', 400, 'VALIDATION_ERROR');
    }

    const upperHub = hubId.toUpperCase();
    const cleanPass = passPayload.trim();

    const filter = {
      hubId: upperHub,
      $or: [
        { collectionToken: cleanPass },
        { qrToken: cleanPass },
        { reservationId: cleanPass }
      ]
    };

    if (volunteerId) {
      filter.$and = [
        {
          $or: [
            { volunteerId },
            { userId: volunteerId.match(/^[0-9a-fA-F]{24}$/) ? volunteerId : null }
          ]
        }
      ];
    }

    const reservation = await Reservation.findOne(filter);
    if (!reservation) {
      return errorResponse(res, 'No matching active reservation found for this pass at this Hub Point.', 404, 'PASS_NOT_FOUND');
    }

    if (reservation.status === 'collected') {
      return errorResponse(res, 'This reservation pass has already been collected.', 409, 'ALREADY_COLLECTED');
    }

    if (reservation.status === 'cancelled') {
      return errorResponse(res, 'This reservation has been cancelled.', 400, 'RESERVATION_CANCELLED');
    }

    if (reservation.expiresAt && reservation.expiresAt < new Date()) {
      reservation.status = 'expired';
      await reservation.save();
      return errorResponse(res, 'This reservation pass has expired.', 400, 'PASS_EXPIRED');
    }

    return successResponse(res, {
      reservation: reservation.toJSON(),
      collectionToken: reservation.collectionToken
    });
  } catch (err) {
    next(err);
  }
};

export const confirmCollectionSession = async (req, res, next) => {
  try {
    const { hubId } = req.params;
    const { reservationId, volunteerId, collectionToken, idempotencyKey } = req.body;
    const headerKey = req.headers['idempotency-key'] || idempotencyKey;

    if (!reservationId) {
      return errorResponse(res, 'reservationId is required.', 400, 'VALIDATION_ERROR');
    }

    const upperHub = hubId.toUpperCase();

    // 1. Identify candidate reservation record
    const candidate = await Reservation.findOne({
      hubId: upperHub,
      $or: [
        { reservationId },
        { collectionToken: collectionToken || reservationId },
        { _id: reservationId.match(/^[0-9a-fA-F]{24}$/) ? reservationId : null }
      ]
    });

    if (!candidate) {
      return errorResponse(res, 'Reservation not found at this Hub.', 404, 'RESERVATION_NOT_FOUND');
    }

    if (candidate.status === 'collected') {
      return errorResponse(res, 'This reservation pass has already been collected.', 409, 'ALREADY_COLLECTED');
    }

    if (candidate.status === 'cancelled') {
      return errorResponse(res, 'This reservation has been cancelled.', 400, 'RESERVATION_CANCELLED');
    }

    if (candidate.expiresAt && candidate.expiresAt < new Date()) {
      return errorResponse(res, 'This reservation pass has expired.', 400, 'PASS_EXPIRED');
    }

    // 2. Concurrency-safe atomic claim on reservation
    const now = new Date();
    const reservation = await Reservation.findOneAndUpdate(
      {
        _id: candidate._id,
        status: { $in: ['confirmed', 'ready', 'pending'] }
      },
      {
        $set: {
          status: 'collected',
          collectedAt: now
        }
      },
      { new: true }
    );

    if (!reservation) {
      return errorResponse(res, 'Reservation already collected, expired or invalid.', 409, 'ALREADY_COLLECTED');
    }

    // 3. Conditional atomic inventory shift (qtyReserved -> qtyDistributed)
    const batch = await Inventory.findOneAndUpdate(
      {
        batchId: reservation.batchId,
        qtyReserved: { $gte: reservation.quantity }
      },
      {
        $inc: {
          qtyReserved: -reservation.quantity,
          qtyDistributed: reservation.quantity
        }
      },
      { new: true }
    );

    if (!batch) {
      // Rollback compensation in case of inventory inconsistency
      await Reservation.findByIdAndUpdate(candidate._id, {
        $set: {
          status: candidate.status,
          collectedAt: null
        }
      });
      return errorResponse(
        res,
        'Inventory stock error during collection. Please contact Hub coordinator.',
        500,
        'INVENTORY_UPDATE_FAILED'
      );
    }

    // Reward volunteer points
    if (reservation.userId) {
      await User.findByIdAndUpdate(reservation.userId, { $inc: { points: 20 } });
    }

    // Log Activity (logged once on successful collection)
    const act = new Activity({
      activityId: `ACT-${Date.now()}`,
      userId: reservation.userId,
      volunteerId: reservation.volunteerId,
      hubId: upperHub,
      actionType: 'RESERVATION_COLLECTED',
      description: `Collected ${reservation.quantity} ${reservation.unit} of ${reservation.itemName} from kiosk`,
      metadata: { reservationId: reservation.reservationId, batchId: reservation.batchId }
    });
    await act.save();

    // Socket broadcasts
    if (batch) {
      emitInventoryUpdated({ hubId: upperHub, batchId: reservation.batchId, qtyAvailable: batch.qtyAvailable });
    }
    emitReservationUpdated(reservation.volunteerId, reservation.toJSON());
    emitActivity(act.toJSON());

    return successResponse(
      res,
      { reservation: reservation.toJSON() },
      'Collection confirmed! Dispensing items. Have a safe community distribution.'
    );
  } catch (err) {
    next(err);
  }
};

export const depositDonationAtHub = async (req, res, next) => {
  try {
    const { hubId } = req.params;
    const { volunteerId, category, quantity, unit, itemDescription, details } = req.body;

    if (!category || !quantity || quantity <= 0 || !itemDescription) {
      return errorResponse(res, 'Category, positive quantity, and item description are required.', 400, 'VALIDATION_ERROR');
    }

    const upperHub = hubId.toUpperCase();
    const cleanQty = parseInt(quantity, 10);
    const donationId = `DON-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const batchId = `B-${upperHub}-${category.substring(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`;

    // Create Donation
    const donation = new Donation({
      donationId,
      volunteerId: volunteerId || null,
      hubId: upperHub,
      category: category.toLowerCase(),
      quantity: cleanQty,
      unit: unit || 'units',
      itemDescription: itemDescription.trim(),
      details: details || {},
      status: 'received',
      batchId
    });
    await donation.save();

    // Create / Update Inventory batch so it appears immediately on hub shelves!
    const inventory = new Inventory({
      batchId,
      hubId: upperHub,
      category: category.toLowerCase(),
      itemName: itemDescription.trim(),
      description: `Community donation at ${upperHub}`,
      qtyTotal: cleanQty,
      qtyAvailable: cleanQty,
      qtyReserved: 0,
      qtyDistributed: 0,
      unit: unit || 'units',
      storageLocker: 'Bay Kiosk Intake',
      dietaryType: details?.dietaryType || 'General',
      status: 'available'
    });
    await inventory.save();

    // Reward volunteer if logged in
    if (volunteerId) {
      await User.findOneAndUpdate(
        {
          $or: [
            { volunteerId },
            { _id: volunteerId.match(/^[0-9a-fA-F]{24}$/) ? volunteerId : null }
          ]
        },
        { $inc: { points: 25 } }
      );
    }

    // Log Activity
    const act = new Activity({
      activityId: `ACT-${Date.now()}`,
      volunteerId,
      hubId: upperHub,
      actionType: 'DONATION_RECEIVED',
      description: `Donation intake: ${cleanQty} ${unit || 'units'} of ${itemDescription} at ${upperHub}`,
      metadata: { donationId, batchId }
    });
    await act.save();

    // Real-time broadcasts
    emitInventoryUpdated({ hubId: upperHub, batchId, qtyAvailable: cleanQty });
    emitActivity(act.toJSON());

    return successResponse(
      res,
      {
        donation: donation.toJSON(),
        inventory: inventory.toJSON()
      },
      'Resource intake accepted and added to hub inventory.',
      201
    );
  } catch (err) {
    next(err);
  }
};

