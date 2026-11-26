import express from 'express';
import authRoutes from './authRoutes.js';
import hubRoutes from './hubRoutes.js';
import catalogueRoutes from './catalogueRoutes.js';
import volunteerRoutes from './volunteerRoutes.js';
import adminRoutes from './adminRoutes.js';
import { successResponse } from '../utils/response.js';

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

// Mount modules
router.use('/auth', authRoutes);
router.use('/hubs', hubRoutes);
router.use('/catalogue', catalogueRoutes);
router.use('/volunteers', volunteerRoutes);
router.use('/admin', adminRoutes);

export default router;

