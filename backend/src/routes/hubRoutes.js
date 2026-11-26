import express from 'express';
import {
  getHubs,
  getHubDetails,
  createHub,
  getHubInventory,
  getAllAvailableInventory,
  getBatchDetails,
  getPublicStats
} from '../controllers/hubController.js';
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

// Hubs CRUD / Discovery
router.get('/', getHubs);
router.post('/', createHub);

// Kiosk Collection & Donation Endpoints for a specific Hub
router.get('/:hubId/collection-sessions/active/:userId', getActiveCollectionSession);
router.post('/:hubId/collection-sessions/verify-pass', verifyCollectionPass);
router.post('/:hubId/collection-sessions/confirm', confirmCollectionSession);
router.post('/:hubId/donate', depositDonationAtHub);

// Specific Hub Details & Hub Inventory
router.get('/:hubId', getHubDetails);
router.get('/:hubId/inventory', getHubInventory);

export default router;

