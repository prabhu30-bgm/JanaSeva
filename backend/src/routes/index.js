import express from 'express';
import crypto from 'crypto';
import authRoutes from './authRoutes.js';
import hubRoutes from './hubRoutes.js';
import catalogueRoutes from './catalogueRoutes.js';
import volunteerRoutes from './volunteerRoutes.js';
import adminRoutes from './adminRoutes.js';
import { successResponse, errorResponse } from '../utils/response.js';
import { releaseExpiredReservations } from '../services/reservationService.js';

const router = express.Router();

// Health check
router.get('/health', (req, res) => {
  return successResponse(res, {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    service: 'JanaSeva Backend API'
  }, 'Service is running');
});

// Scheduled cron endpoint for serverless reservation hold expiration (protected by CRON_SECRET)
const handleExpireReservationsCron = async (req, res, next) => {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader = String(req.headers.authorization || '');
      const expected = `Bearer ${cronSecret}`;
      const a = Buffer.from(authHeader, 'utf8');
      const b = Buffer.from(expected, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return errorResponse(res, 'Unauthorized cron invocation.', 401, 'UNAUTHORIZED');
      }
    } else if (process.env.NODE_ENV === 'production') {
      return errorResponse(res, 'CRON_SECRET must be configured in production.', 503, 'CRON_NOT_CONFIGURED');
    }

    const released = await releaseExpiredReservations();
    return successResponse(res, {
      releasedCount: released.length,
      released
    }, 'Reservation expiry sweep completed.');
  } catch (err) {
    next(err);
  }
};

router.get('/cron/expire-reservations', handleExpireReservationsCron);
router.post('/cron/expire-reservations', handleExpireReservationsCron);

// Mount modules
router.use('/auth', authRoutes);
router.use('/hubs', hubRoutes);
router.use('/catalogue', catalogueRoutes);
router.use('/volunteers', volunteerRoutes);
router.use('/admin', adminRoutes);

export default router;

