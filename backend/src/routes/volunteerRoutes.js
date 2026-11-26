import express from 'express';
import {
  getDashboard,
  getReservations,
  getReservationById,
  createReservation,
  cancelReservation,
  getActivities,
  getNotifications,
  markNotificationRead,
  getCollectedItems,
  getDistributions,
  getDistributionById,
  recordDistribution
} from '../controllers/volunteerController.js';
import { authenticateUser } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(authenticateUser);

router.get('/dashboard', getDashboard);
router.get('/reservations', getReservations);
router.get('/reservations/:id', getReservationById);
router.post('/reservations', createReservation);
router.post('/reservations/:id/cancel', cancelReservation);
router.get('/activities', getActivities);
router.get('/notifications', getNotifications);
router.patch('/notifications/:id/read', markNotificationRead);
router.get('/collections', getCollectedItems);
router.get('/distributions', getDistributions);
router.get('/distributions/:id', getDistributionById);
router.post('/distributions', recordDistribution);

export default router;

