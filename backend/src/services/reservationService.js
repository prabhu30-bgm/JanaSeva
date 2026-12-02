import Reservation from '../models/Reservation.js';
import Inventory from '../models/Inventory.js';
import Activity from '../models/Activity.js';
import Notification from '../models/Notification.js';
import {
  emitInventoryUpdated,
  emitReservationUpdated,
  emitNotification,
  emitActivity
} from '../sockets/socketManager.js';
import logger from '../utils/logger.js';
import { generateCryptoId } from '../utils/validators.js';

let expiryIntervalTimer = null;
let isSweeping = false;

/**
 * Calculate the reservation hold duration (expiration timestamp)
 * @param {string} category - Resource category ('food', 'cloth', etc.)
 * @param {number} [customMinutes] - Optional explicit duration in minutes
 * @returns {Date} Expiration date
 */
export function calculateHoldExpiresAt(category = 'food', customMinutes = null) {
  const parsedCustom = customMinutes !== null && customMinutes !== undefined ? Number(customMinutes) : NaN;
  if (!isNaN(parsedCustom) && parsedCustom >= 1 && parsedCustom <= 1440) {
    return new Date(Date.now() + parsedCustom * 60 * 1000);
  }

  // Food has a stricter default shelf-life hold window (2 hours)
  // Non-perishable goods default to 4 hours (or configurable via env)
  const isFood = (category || '').toLowerCase() === 'food';
  const defaultHours = isFood
    ? parseFloat(process.env.FOOD_RESERVATION_HOLD_HOURS || '2')
    : parseFloat(process.env.RESERVATION_HOLD_HOURS || '4');

  const durationMs = defaultHours * 60 * 60 * 1000;
  return new Date(Date.now() + durationMs);
}

/**
 * Core atomic engine: Find and release all reservations whose deadline has passed.
 * Automatically restores held stock from qtyReserved back to qtyAvailable and broadcasts updates.
 *
 * @returns {Promise<Array>} List of released/restored reservations
 */
export async function releaseExpiredReservations() {
  if (isSweeping) return [];
  isSweeping = true;

  try {
    const now = new Date();

    // 1. Query active reservations that have passed their expiration deadline
    const expiredCandidates = await Reservation.find({
      status: { $in: ['pending', 'confirmed', 'ready'] },
      expiresAt: { $lt: now }
    });

    if (expiredCandidates.length === 0) {
      return [];
    }

    const released = [];

    for (const cand of expiredCandidates) {
      // 2. Concurrency-safe atomic claim on reservation state
      const updatedReservation = await Reservation.findOneAndUpdate(
        {
          _id: cand._id,
          status: { $in: ['pending', 'confirmed', 'ready'] }
        },
        {
          $set: {
            status: 'expired',
            cancellationReason: 'Hold window elapsed without kiosk collection. Stock returned to community pool.'
          }
        },
        { new: true }
      );

      if (!updatedReservation) {
        // Already collected or cancelled concurrently
        continue;
      }

      // 3. Concurrency-safe atomic return of reserved stock back to available pool (scoped to hubId)
      const batch = await Inventory.findOneAndUpdate(
        {
          batchId: updatedReservation.batchId,
          hubId: updatedReservation.hubId,
          qtyReserved: { $gte: updatedReservation.quantity }
        },
        {
          $inc: {
            qtyAvailable: updatedReservation.quantity,
            qtyReserved: -updatedReservation.quantity
          }
        },
        { new: true }
      );

      // 4. Log audit activity
      const act = new Activity({
        activityId: generateCryptoId('ACT-EXP'),
        userId: updatedReservation.userId,
        volunteerId: updatedReservation.volunteerId,
        hubId: updatedReservation.hubId,
        actionType: 'RESERVATION_EXPIRED',
        description: `Reservation ${updatedReservation.reservationId} expired. Restored ${updatedReservation.quantity} ${updatedReservation.unit} of ${updatedReservation.itemName} back to available stock at ${updatedReservation.hubId}.`,
        metadata: {
          reservationId: updatedReservation.reservationId,
          batchId: updatedReservation.batchId,
          restoredQuantity: updatedReservation.quantity,
          hubId: updatedReservation.hubId,
          expiredAt: now
        }
      });
      await act.save();

      // 5. Send notification to the volunteer
      const notif = new Notification({
        notificationId: generateCryptoId('NOTIF-EXP'),
        userId: updatedReservation.userId,
        volunteerId: updatedReservation.volunteerId,
        title: 'Reservation Hold Expired',
        message: `Your reservation (${updatedReservation.reservationId}) for ${updatedReservation.quantity} ${updatedReservation.unit} of "${updatedReservation.itemName}" at ${updatedReservation.hubName} has expired. The reserved items have been returned to available hub stock.`,
        type: 'reservation',
        link: `/reservations`
      });
      await notif.save();

      // 6. Broadcast real-time Socket.IO events to all clients
      if (batch) {
        emitInventoryUpdated({
          hubId: updatedReservation.hubId,
          batchId: updatedReservation.batchId,
          qtyAvailable: batch.qtyAvailable
        });
      }
      emitReservationUpdated(updatedReservation.volunteerId, updatedReservation.toJSON());
      emitNotification(updatedReservation.volunteerId, notif.toJSON());
      emitActivity(act.toJSON());

      logger.info(
        `[ReservationService] Expired reservation ${updatedReservation.reservationId}: Restored ${updatedReservation.quantity} ${updatedReservation.unit} to Hub ${updatedReservation.hubId} (Batch: ${updatedReservation.batchId}). Available: ${batch?.qtyAvailable}`
      );

      released.push({
        reservationId: updatedReservation.reservationId,
        hubId: updatedReservation.hubId,
        batchId: updatedReservation.batchId,
        quantityRestored: updatedReservation.quantity,
        newQtyAvailable: batch?.qtyAvailable
      });
    }

    return released;
  } catch (err) {
    logger.error(`[ReservationService] Error in releaseExpiredReservations: ${err.message}`);
    return [];
  } finally {
    isSweeping = false;
  }
}

/**
 * Start the background expiration sweeping interval timer
 * @param {number} [intervalMs=30000] - Interval between sweeps (defaults to 30s)
 */
export function startReservationExpiryJob(intervalMs = 30000) {
  if (expiryIntervalTimer) {
    clearInterval(expiryIntervalTimer);
  }

  logger.info(`[ReservationService] Starting background reservation expiration engine (every ${intervalMs / 1000}s)...`);

  // Run initial sweep on boot
  releaseExpiredReservations().catch((e) => logger.warn(`[ReservationService] Initial sweep error: ${e.message}`));

  expiryIntervalTimer = setInterval(() => {
    releaseExpiredReservations().catch((e) => logger.warn(`[ReservationService] Interval sweep error: ${e.message}`));
  }, intervalMs);

  return expiryIntervalTimer;
}

/**
 * Stop the background sweeping interval timer
 */
export function stopReservationExpiryJob() {
  if (expiryIntervalTimer) {
    clearInterval(expiryIntervalTimer);
    expiryIntervalTimer = null;
    logger.info('[ReservationService] Background reservation expiration engine stopped.');
  }
}

export default {
  calculateHoldExpiresAt,
  releaseExpiredReservations,
  startReservationExpiryJob,
  stopReservationExpiryJob
};
