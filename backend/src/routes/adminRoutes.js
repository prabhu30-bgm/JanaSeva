import express from 'express';
import {
  getAllUsers,
  updateUserStatus,
  deleteUser,
  getAdminAnalytics,
  getAllDistributions
} from '../controllers/adminController.js';
import { authenticateUser, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

// Enforce strict authentication and admin role verification
router.use(authenticateUser, requireRole('admin', 'super_admin'));

router.get('/users', getAllUsers);
router.patch('/users/:userId/status', updateUserStatus);
router.delete('/users/:userId', deleteUser);
router.get('/analytics', getAdminAnalytics);
router.get('/distributions', getAllDistributions);
router.get('/dispatches', getAllDistributions);

export default router;

