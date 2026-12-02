import Reservation from '../models/Reservation.js';
import Inventory from '../models/Inventory.js';
import Donation from '../models/Donation.js';
import Activity from '../models/Activity.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { successResponse, errorResponse } from '../utils/response.js';
import {
  emitInventoryUpdated,
  emitReservationUpdated,
  emitActivity,
  emitNotification
} from '../sockets/socketManager.js';
import { releaseExpiredReservations } from '../services/reservationService.js';
import { runWithTransaction } from '../utils/dbTransaction.js';
import { parseStrictPositiveInt, generateCryptoId } from '../utils/validators.js';

function isAdminUser(user) {
  return user?.role === 'admin' || user?.role === 'super_admin';
}

function isReservationOwner(reservation, user) {
  if (!reservation || !user) return false;
  return (
    (reservation.userId && reservation.userId.toString() === user._id.toString()) ||
    (reservation.volunteerId && user.volunteerId && reservation.volunteerId === user.volunteerId)
  );
}

export const getActiveCollectionSession = async (req, res, next) => {
  try {
    await releaseExpiredReservations();

    const { hubId, userId } = req.params;
    const upperHub = hubId.toUpperCase();
    const caller = req.user;

    // Prevent callers from querying another user's active reservation
    const matchesCaller =
      caller._id.toString() === userId ||
      (caller.volunteerId && caller.volunteerId === userId);

    if (!matchesCaller && !isAdminUser(caller)) {
      return errorResponse(res, 'Access denied: cannot query another volunteer’s active session.', 403, 'FORBIDDEN');
    }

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
    const caller = req.user;

    if (!passPayload || typeof passPayload !== 'string' || !passPayload.trim()) {
      return errorResponse(res, 'Collection pass code or QR pass token is required.', 400, 'VALIDATION_ERROR');
    }

    const upperHub = hubId.toUpperCase();
    const cleanPass = passPayload.trim();

    // Support structured QR pass JSON if scanned from QR code, else direct pass token string
    let extractedToken = cleanPass;
    if (cleanPass.startsWith('{')) {
      try {
        const parsed = JSON.parse(cleanPass);
        extractedToken = parsed.collectionToken || parsed.qrToken || '';
      } catch {
        return errorResponse(res, 'Malformed QR pass payload.', 400, 'INVALID_PASS_FORMAT');
      }
    }

    if (!extractedToken) {
      return errorResponse(res, 'Collection pass token is required.', 400, 'VALIDATION_ERROR');
    }

    // Require actual collectionToken / qrToken match (never look up by reservationId alone)
    const filter = {
      hubId: upperHub,
      $or: [{ collectionToken: extractedToken }, { qrToken: extractedToken }]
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

    // Authorization check: only reservation owner or admin/coordinator
    if (!isReservationOwner(reservation, caller) && !isAdminUser(caller)) {
      return errorResponse(res, 'Access denied: this collection pass belongs to another volunteer.', 403, 'FORBIDDEN');
    }

    if (reservation.status === 'collected') {
      return errorResponse(res, 'This reservation pass has already been collected.', 409, 'ALREADY_COLLECTED');
    }

    if (reservation.status === 'cancelled') {
      return errorResponse(res, 'This reservation has been cancelled.', 400, 'RESERVATION_CANCELLED');
    }

    if (reservation.expiresAt && reservation.expiresAt < new Date()) {
      await releaseExpiredReservations();
      return errorResponse(res, 'This reservation pass has expired and items were released back to Hub stock.', 400, 'PASS_EXPIRED');
    }

    return successResponse(res, {
      reservation: reservation.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

export const confirmCollectionSession = async (req, res, next) => {
  try {
    const { hubId } = req.params;
    const { reservationId, collectionToken, idempotencyKey } = req.body;
    const headerKey = req.headers['idempotency-key'] || idempotencyKey;
    const caller = req.user;

    if (!reservationId || !collectionToken) {
      return errorResponse(
        res,
        'Both reservationId and a valid collectionToken are required to confirm collection.',
        400,
        'VALIDATION_ERROR'
      );
    }

    const upperHub = hubId.toUpperCase();
    const cleanResId = String(reservationId).trim();
    const cleanToken = String(collectionToken).trim();

    // 1. Identify candidate reservation matching hub, reservationId, AND collectionToken
    const candidate = await Reservation.findOne({
      hubId: upperHub,
      $and: [
        {
          $or: [
            { reservationId: cleanResId },
            { _id: cleanResId.match(/^[0-9a-fA-F]{24}$/) ? cleanResId : null }
          ]
        },
        {
          $or: [{ collectionToken: cleanToken }, { qrToken: cleanToken }]
        }
      ]
    });

    if (!candidate) {
      return errorResponse(
        res,
        'Reservation not found at this Hub or invalid collection pass token.',
        404,
        'RESERVATION_NOT_FOUND'
      );
    }

    // Ownership or admin check
    if (!isReservationOwner(candidate, caller) && !isAdminUser(caller)) {
      return errorResponse(res, 'Access denied: cannot confirm collection for another user.', 403, 'FORBIDDEN');
    }

    if (candidate.status === 'collected') {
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
      await releaseExpiredReservations();
      return errorResponse(
        res,
        'This reservation pass has expired and items were released back to Hub stock.',
        400,
        'PASS_EXPIRED'
      );
    }

    const now = new Date();
    const { reservation, batch, act } = await runWithTransaction(async (session, registerCompensation) => {
      const opts = session ? { new: true, session } : { new: true };

      // 2. Atomic reservation state transition
      const updatedRes = await Reservation.findOneAndUpdate(
        {
          _id: candidate._id,
          hubId: upperHub,
          status: { $in: ['confirmed', 'ready', 'pending'] }
        },
        {
          $set: {
            status: 'collected',
            collectedAt: now,
            idempotencyKey: headerKey || null
          }
        },
        opts
      );

      if (!updatedRes) {
        const err = new Error('Reservation already collected, expired or invalid.');
        err.statusCode = 409;
        err.code = 'ALREADY_COLLECTED';
        throw err;
      }

      registerCompensation(async () => {
        await Reservation.findByIdAndUpdate(candidate._id, {
          $set: {
            status: candidate.status,
            collectedAt: null,
            idempotencyKey: candidate.idempotencyKey || null
          }
        });
      });

      // 3. Conditional atomic inventory shift (qtyReserved -> qtyDistributed) scoped to hubId
      const updatedBatch = await Inventory.findOneAndUpdate(
        {
          batchId: updatedRes.batchId,
          hubId: upperHub,
          qtyReserved: { $gte: updatedRes.quantity }
        },
        {
          $inc: {
            qtyReserved: -updatedRes.quantity,
            qtyDistributed: updatedRes.quantity
          }
        },
        opts
      );

      if (!updatedBatch) {
        const err = new Error('Inventory stock error during collection. Please contact Hub coordinator.');
        err.statusCode = 500;
        err.code = 'INVENTORY_UPDATE_FAILED';
        throw err;
      }

      registerCompensation(async () => {
        await Inventory.findOneAndUpdate(
          { batchId: updatedRes.batchId, hubId: upperHub },
          {
            $inc: {
              qtyReserved: updatedRes.quantity,
              qtyDistributed: -updatedRes.quantity
            }
          }
        );
      });

      // 4. Reward volunteer points
      if (updatedRes.userId) {
        await User.findByIdAndUpdate(
          updatedRes.userId,
          { $inc: { points: 20 } },
          session ? { session } : {}
        );
      }

      // 5. Log Activity
      const newAct = new Activity({
        activityId: generateCryptoId('ACT'),
        userId: updatedRes.userId,
        volunteerId: updatedRes.volunteerId,
        hubId: upperHub,
        actionType: 'RESERVATION_COLLECTED',
        description: `Collected ${updatedRes.quantity} ${updatedRes.unit} of ${updatedRes.itemName} from kiosk`,
        metadata: { reservationId: updatedRes.reservationId, batchId: updatedRes.batchId }
      });
      await newAct.save(session ? { session } : {});

      return { reservation: updatedRes, batch: updatedBatch, act: newAct };
    });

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
    if (err.statusCode) {
      return errorResponse(res, err.message, err.statusCode, err.code || 'COLLECTION_ERROR');
    }
    next(err);
  }
};

export const depositDonationAtHub = async (req, res, next) => {
  try {
    const { hubId } = req.params;
    const { category, quantity, unit, itemDescription, details, idempotencyKey } = req.body;
    const key = req.headers['idempotency-key'] || idempotencyKey;
    const caller = req.user;

    if (!category || quantity === undefined || quantity === null || !itemDescription) {
      return errorResponse(res, 'Category, quantity, and item description are required.', 400, 'VALIDATION_ERROR');
    }

    // 1. Strict category normalization and validation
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

    // 2. Strict positive integer validation
    const MAX_DONATION_QTY = 5000;
    const cleanQty = parseStrictPositiveInt(quantity, { min: 1, max: MAX_DONATION_QTY });
    if (cleanQty === null) {
      return errorResponse(
        res,
        `Quantity must be a strict whole integer between 1 and ${MAX_DONATION_QTY}.`,
        400,
        'INVALID_QUANTITY'
      );
    }

    const upperHub = hubId.toUpperCase();

    // Determine donor attribution strictly from authenticated user (admins may attribute to another volunteer)
    let attributedUser = caller;
    if (isAdminUser(caller) && req.body.volunteerId) {
      const targetUser = await User.findOne({
        $or: [
          { volunteerId: req.body.volunteerId },
          { _id: String(req.body.volunteerId).match(/^[0-9a-fA-F]{24}$/) ? req.body.volunteerId : null }
        ]
      });
      if (targetUser) attributedUser = targetUser;
    }

    const attributedVolunteerId = attributedUser.volunteerId || attributedUser._id.toString();

    // 3. Idempotency protection scoped to hubId and donor user
    if (key) {
      const existing = await Donation.findOne({
        idempotencyKey: key,
        hubId: upperHub,
        $or: [{ userId: attributedUser._id }, { volunteerId: attributedVolunteerId }]
      });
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

    const FOOD_EXPIRY_THRESHOLD_HOURS = parseInt(process.env.FOOD_EXPIRY_THRESHOLD_HOURS || '4', 10);

    // 4. Acceptance & Rejection Rules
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
        const minSafeTimestamp = Date.now() + FOOD_EXPIRY_THRESHOLD_HOURS * 60 * 60 * 1000;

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
    } else if (details?.isDamaged === true || details?.condition === 'unusable' || details?.condition === 'damaged') {
      outcome = 'rejected';
      acceptedQuantity = 0;
      rejectedQuantity = cleanQty;
      rejectionReason = 'Items declared damaged, soiled, or unusable cannot be accepted into community inventory.';
    }

    const donationId = generateCryptoId('DON');
    const batchId =
      acceptedQuantity > 0
        ? generateCryptoId(`B-${upperHub}-${normCat.substring(0, 3).toUpperCase()}`, 4)
        : null;

    // 5. Execute Donation + Inventory + Reward + Activity atomically
    const { donation, inventory, notif, act } = await runWithTransaction(async (session, registerCompensation) => {
      const saveOpts = session ? { session } : {};

      const don = new Donation({
        donationId,
        userId: attributedUser._id,
        volunteerId: attributedVolunteerId,
        donorName: attributedUser.name || 'Community Donor',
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
        idempotencyKey: key || null
      });
      await don.save(saveOpts);

      registerCompensation(async () => {
        await Donation.deleteOne({ _id: don._id });
      });

      let inv = null;
      if (acceptedQuantity > 0) {
        inv = new Inventory({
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
        await inv.save(saveOpts);

        registerCompensation(async () => {
          await Inventory.deleteOne({ _id: inv._id });
        });
      }

      if (acceptedQuantity > 0) {
        await User.findByIdAndUpdate(
          attributedUser._id,
          { $inc: { points: 25 } },
          session ? { session } : {}
        );
      }

      const newNotif = new Notification({
        notificationId: generateCryptoId('NOTIF'),
        userId: attributedUser._id,
        volunteerId: attributedVolunteerId,
        title: acceptedQuantity > 0 ? 'Donation Accepted' : 'Donation Assessment Update',
        message:
          acceptedQuantity > 0
            ? `Your contribution of ${acceptedQuantity} ${unit || 'units'} of "${itemDescription}" at ${upperHub} was accepted into community stock.`
            : `Your contribution of ${cleanQty} ${unit || 'units'} of "${itemDescription}" at ${upperHub} could not be accepted. Reason: ${rejectionReason}`,
        type: 'inventory'
      });
      await newNotif.save(saveOpts);

      const newAct = new Activity({
        activityId: generateCryptoId('ACT'),
        userId: attributedUser._id,
        volunteerId: attributedVolunteerId,
        hubId: upperHub,
        actionType: acceptedQuantity > 0 ? 'DONATION_RECEIVED' : 'DONATION_REJECTED',
        description:
          acceptedQuantity > 0
            ? `Donation intake accepted: ${acceptedQuantity} ${unit || 'units'} of ${itemDescription} at ${upperHub}`
            : `Donation rejected: ${cleanQty} ${unit || 'units'} of ${itemDescription} at ${upperHub}. Reason: ${rejectionReason}`,
        metadata: { donationId, batchId, acceptedQuantity, rejectedQuantity, rejectionReason }
      });
      await newAct.save(saveOpts);

      return { donation: don, inventory: inv, notif: newNotif, act: newAct };
    });

    if (inventory) {
      emitInventoryUpdated({ hubId: upperHub, batchId, qtyAvailable: acceptedQuantity, category: normCat });
    }
    if (notif) {
      emitNotification(attributedVolunteerId, notif.toJSON());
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
    if (err?.code === 11000 && (req.headers['idempotency-key'] || req.body?.idempotencyKey)) {
      const key = req.headers['idempotency-key'] || req.body?.idempotencyKey;
      const existing = await Donation.findOne({ idempotencyKey: key, hubId: req.params.hubId.toUpperCase() });
      if (existing) {
        return successResponse(res, { donation: existing.toJSON(), idempotentReplay: true }, 'Donation intake already processed.');
      }
    }
    next(err);
  }
};
