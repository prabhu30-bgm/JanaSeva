import Reservation from '../models/Reservation.js';
import Inventory from '../models/Inventory.js';
import Donation from '../models/Donation.js';
import Activity from '../models/Activity.js';
import User from '../models/User.js';
import Hub from '../models/Hub.js';
import Notification from '../models/Notification.js';
import { successResponse, errorResponse } from '../utils/response.js';
import {
  emitInventoryUpdated,
  emitReservationUpdated,
  emitActivity,
  emitNotification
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
      // Idempotent replay: if submitted with the same idempotency key, return success
      if (headerKey && candidate.idempotencyKey === headerKey) {
        return successResponse(
          res,
          {
            reservation: candidate.toJSON(),
            alreadyCollected: true
          },
          'Collection already confirmed.'
        );
      }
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
          collectedAt: now,
          idempotencyKey: headerKey || null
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
    const { volunteerId, category, quantity, unit, itemDescription, details, idempotencyKey } = req.body;
    const key = req.headers['idempotency-key'] || idempotencyKey;

    if (!category || quantity === undefined || quantity === null || !itemDescription) {
      return errorResponse(res, 'Category, quantity, and item description are required.', 400, 'VALIDATION_ERROR');
    }

    // 1. Strict category normalization and validation (food, cloth, books, other)
    const rawCat = (category || '').toLowerCase().trim();
    const normCat = rawCat === 'clothing' ? 'cloth' : rawCat;
    const ALLOWED_CATEGORIES = ['food', 'cloth', 'books', 'other'];

    if (!ALLOWED_CATEGORIES.includes(normCat)) {
      return errorResponse(
        res,
        `Invalid donation category '${category}'. Allowed categories: ${ALLOWED_CATEGORIES.join(', ')}.`,
        400,
        'INVALID_CATEGORY'
      );
    }

    // 2. Quantity validation (positive integer up to max parcel limit)
    const cleanQty = parseInt(quantity, 10);
    const MAX_DONATION_QTY = 5000;
    if (isNaN(cleanQty) || cleanQty <= 0 || cleanQty > MAX_DONATION_QTY) {
      return errorResponse(
        res,
        `Quantity must be a positive integer between 1 and ${MAX_DONATION_QTY}.`,
        400,
        'INVALID_QUANTITY'
      );
    }

    // 3. Idempotency protection against duplicate kiosk submissions
    if (key) {
      const existing = await Donation.findOne({ idempotencyKey: key });
      if (existing) {
        return successResponse(
          res,
          {
            donation: existing.toJSON(),
            idempotentReplay: true
          },
          'Donation intake already processed.'
        );
      }
    }

    const upperHub = hubId.toUpperCase();
    const FOOD_EXPIRY_THRESHOLD_HOURS = parseInt(process.env.FOOD_EXPIRY_THRESHOLD_HOURS || '4', 10);

    // 4. Acceptance & Rejection Rules (Phase C1)
    let outcome = 'accepted';
    let acceptedQuantity = cleanQty;
    let rejectedQuantity = 0;
    let rejectionReason = null;

    if (normCat === 'food') {
      const expVal = details?.expiryDate || req.body.expiryDate;
      if (!expVal) {
        outcome = 'rejected';
        acceptedQuantity = 0;
        rejectedQuantity = cleanQty;
        rejectionReason = 'Food donation requires a declared expiry or best-before timestamp.';
      } else {
        const expiryTimestamp = new Date(expVal).getTime();
        const minSafeTimestamp = Date.now() + (FOOD_EXPIRY_THRESHOLD_HOURS * 60 * 60 * 1000);

        if (isNaN(expiryTimestamp)) {
          outcome = 'rejected';
          acceptedQuantity = 0;
          rejectedQuantity = cleanQty;
          rejectionReason = 'Invalid expiry date format for food donation.';
        } else if (expiryTimestamp <= Date.now()) {
          outcome = 'rejected';
          acceptedQuantity = 0;
          rejectedQuantity = cleanQty;
          rejectionReason = 'Food donation is expired.';
        } else if (expiryTimestamp < minSafeTimestamp) {
          outcome = 'rejected';
          acceptedQuantity = 0;
          rejectedQuantity = cleanQty;
          rejectionReason = `Food expires in less than ${FOOD_EXPIRY_THRESHOLD_HOURS} hours (minimum safety window is ${FOOD_EXPIRY_THRESHOLD_HOURS}h).`;
        }
      }
    } else {
      // Non-food checks (cloth, books, other)
      if (details?.isDamaged === true || details?.condition === 'unusable' || details?.condition === 'damaged') {
        outcome = 'rejected';
        acceptedQuantity = 0;
        rejectedQuantity = cleanQty;
        rejectionReason = 'Items declared damaged, soiled, or unusable cannot be accepted into community inventory.';
      }
    }

    const donationId = `DON-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const batchId = acceptedQuantity > 0
      ? `B-${upperHub}-${normCat.substring(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`
      : null;

    // 5. Create Donation record
    const donation = new Donation({
      donationId,
      volunteerId: volunteerId || null,
      hubId: upperHub,
      category: normCat,
      quantity: cleanQty,
      acceptedQuantity,
      rejectedQuantity,
      rejectionReason,
      outcome,
      unit: unit || 'units',
      itemDescription: itemDescription.trim(),
      details: details || {},
      status: outcome === 'rejected' ? 'rejected' : outcome === 'partially_accepted' ? 'partially_accepted' : 'accepted',
      batchId,
      idempotencyKey: key
    });
    await donation.save();

    // 6. ONLY acceptedQuantity enters available inventory! Rejected items NEVER enter inventory.
    let inventory = null;
    if (acceptedQuantity > 0) {
      inventory = new Inventory({
        batchId,
        hubId: upperHub,
        category: normCat,
        itemName: itemDescription.trim(),
        description: `Community donation at ${upperHub}`,
        qtyTotal: acceptedQuantity,
        qtyAvailable: acceptedQuantity,
        qtyReserved: 0,
        qtyDistributed: 0,
        unit: unit || 'units',
        storageLocker: 'Bay Kiosk Intake',
        dietaryType: details?.dietaryType || 'General',
        expiryDate: details?.expiryDate ? new Date(details.expiryDate) : null,
        status: 'available'
      });
      await inventory.save();
    }

    // 7. Reward volunteer points & deliver notification with accepted quantity
    let user = null;
    if (volunteerId) {
      user = await User.findOne({
        $or: [
          { volunteerId },
          { _id: volunteerId.match(/^[0-9a-fA-F]{24}$/) ? volunteerId : null }
        ]
      });

      if (user) {
        if (acceptedQuantity > 0) {
          await User.findByIdAndUpdate(user._id, { $inc: { points: 25 } });
        }

        const notif = new Notification({
          notificationId: `NOTIF-${Date.now()}`,
          userId: user._id,
          volunteerId: user.volunteerId || volunteerId,
          title: acceptedQuantity > 0 ? 'Donation Accepted' : 'Donation Assessment Update',
          message: acceptedQuantity > 0
            ? `Your contribution of ${acceptedQuantity} ${unit || 'units'} of "${itemDescription}" at ${upperHub} was accepted into community stock.`
            : `Your contribution of ${cleanQty} ${unit || 'units'} of "${itemDescription}" at ${upperHub} could not be accepted. Reason: ${rejectionReason}`,
          type: 'inventory'
        });
        await notif.save();
        emitNotification(user.volunteerId || user._id.toString(), notif.toJSON());
      }
    }

    // 8. Log Activity
    const act = new Activity({
      activityId: `ACT-${Date.now()}`,
      userId: user?._id || null,
      volunteerId: user?.volunteerId || volunteerId,
      hubId: upperHub,
      actionType: acceptedQuantity > 0 ? 'DONATION_RECEIVED' : 'DONATION_REJECTED',
      description: acceptedQuantity > 0
        ? `Donation intake accepted: ${acceptedQuantity} ${unit || 'units'} of ${itemDescription} at ${upperHub}`
        : `Donation rejected: ${cleanQty} ${unit || 'units'} of ${itemDescription} at ${upperHub}. Reason: ${rejectionReason}`,
      metadata: { donationId, batchId, acceptedQuantity, rejectedQuantity, rejectionReason }
    });
    await act.save();

    // 9. Real-time broadcasts
    if (inventory) {
      emitInventoryUpdated({ hubId: upperHub, batchId, qtyAvailable: acceptedQuantity, category: normCat });
    }
    emitActivity(act.toJSON());

    return successResponse(
      res,
      {
        donation: donation.toJSON(),
        inventory: inventory ? inventory.toJSON() : null,
        accepted: acceptedQuantity > 0,
        acceptedQuantity,
        rejectedQuantity,
        rejectionReason
      },
      acceptedQuantity > 0
        ? 'Resource intake accepted and added to hub inventory.'
        : `Donation assessed: not accepted into stock (${rejectionReason}).`,
      201
    );
  } catch (err) {
    next(err);
  }
};

