import express from 'express';
import {
  register,
  verifyContact,
  resendVerification,
  login,
  refreshToken,
  getMe,
  logout,
  forgotPassword,
  resetPassword,
  getQrIdentity,
  verifyQrIdentity,
  updateProfile
} from '../controllers/authController.js';
import { authenticateUser, optionalAuthenticateUser } from '../middleware/authMiddleware.js';
import { authLimiter, otpLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

router.post('/register', authLimiter, register);
router.post('/verify-otp', otpLimiter, verifyContact);
router.post('/resend-otp', otpLimiter, resendVerification);
router.post('/verify-contact', otpLimiter, verifyContact);
router.post('/resend-verification', otpLimiter, resendVerification);
router.post('/login', authLimiter, login);
router.post('/refresh-token', refreshToken);
router.get('/me', authenticateUser, getMe);
router.post('/logout', logout);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

// QR Identity routes
router.get('/qr-identity', authenticateUser, getQrIdentity);
router.post('/verify-qr-identity', optionalAuthenticateUser, verifyQrIdentity);

// Profile
router.patch('/profile', authenticateUser, updateProfile);

export default router;

