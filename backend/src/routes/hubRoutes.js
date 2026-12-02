import express from 'express';
import {
  getHubs,
  getHubDetails,
  createHub,
  updateHub,
  deleteHub,
  getHubInventory,
  getAllAvailableInventory,
  getBatchDetails,
  getPublicStats
} from '../controllers/hubController.js';
import { authenticateUser, requireRole } from '../middleware/authMiddleware.js';
import {
  getActiveCollectionSession,
  verifyCollectionPass,
  confirmCollectionSession,
  depositDonationAtHub
} from '../controllers/kioskController.js';

const router = express.Router();

// Public Stats & General Inventory
router.get('/stats/public', getPublicStats);
router.get('/inventory/all', getAllAvailableInventory);
router.get('/inventory/batch/:batchId', getBatchDetails);

// Hubs CRUD / Discovery - Admin protected for modifications
router.get('/', getHubs);
router.post('/', authenticateUser, requireRole('admin', 'super_admin'), createHub);
router.patch('/:hubId', authenticateUser, requireRole('admin', 'super_admin'), updateHub);
router.put('/:hubId', authenticateUser, requireRole('admin', 'super_admin'), updateHub);
router.delete('/:hubId', authenticateUser, requireRole('admin', 'super_admin'), deleteHub);

// Kiosk Collection & Donation Endpoints for a specific Hub (Authenticated)
router.get('/:hubId/collection-sessions/active/:userId', authenticateUser, getActiveCollectionSession);
router.post('/:hubId/collection-sessions/verify-pass', authenticateUser, verifyCollectionPass);
router.post('/:hubId/collection-sessions/confirm', authenticateUser, confirmCollectionSession);
router.post('/:hubId/donate', authenticateUser, depositDonationAtHub);

// Specific Hub Details & Hub Inventory
router.get('/:hubId', getHubDetails);
router.get('/:hubId/inventory', getHubInventory);

export default router;

