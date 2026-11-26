import express from 'express';
import {
  getAllUsers,
  updateUserStatus,
  deleteUser,
  getAdminAnalytics
} from '../controllers/adminController.js';
import { optionalAuthenticateUser } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(optionalAuthenticateUser);

router.get('/users', getAllUsers);
router.patch('/users/:userId/status', updateUserStatus);
router.delete('/users/:userId', deleteUser);
router.get('/analytics', getAdminAnalytics);

export default router;

