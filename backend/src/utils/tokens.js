import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const JWT_SECRET = process.env.JWT_SECRET || 'janaseva_jwt_access_secret_super_secure_key_2026_mca_project';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'janaseva_jwt_refresh_secret_super_secure_key_2026_mca_project';
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
const QR_SECRET = process.env.QR_SECRET || 'janaseva_qr_identity_signature_secret_2026';

export const generateAccessToken = (user) => {
  return jwt.sign(
    {
      id: user._id || user.id,
      email: user.email,
      role: user.role,
      volunteerId: user.volunteerId
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
};

export const generateRefreshToken = (user) => {
  return jwt.sign(
    {
      id: user._id || user.id,
      email: user.email,
      tokenVersion: user.tokenVersion || 0
    },
    JWT_REFRESH_SECRET,
    { expiresIn: JWT_REFRESH_EXPIRES_IN }
  );
};

export const verifyAccessToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
};

export const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, JWT_REFRESH_SECRET);
  } catch (err) {
    return null;
  }
};

export const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
});

export const generateVerificationCode = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

export const generateQrIdentityPayload = (user) => {
  const timestamp = Date.now();
  const raw = `${user._id || user.id}:${user.volunteerId || ''}:${timestamp}`;
  const signature = crypto.createHmac('sha256', QR_SECRET).update(raw).digest('hex');
  return `JANASEVA:VOL:${user.volunteerId || user._id}:${timestamp}:${signature}`;
};

export const verifyQrIdentityPayload = (payload) => {
  if (!payload || typeof payload !== 'string') return null;
  const parts = payload.split(':');
  if (parts.length < 5 || parts[0] !== 'JANASEVA' || parts[1] !== 'VOL') {
    return null;
  }
  const volunteerIdOrId = parts[2];
  const timestamp = parseInt(parts[3], 10);
  const signature = parts[4];

  // Check if timestamp is valid (within 30 days)
  if (isNaN(timestamp) || Date.now() - timestamp > 30 * 24 * 60 * 60 * 1000) {
    return null;
  }

  // We can return the volunteer identifier
  return { volunteerId: volunteerIdOrId, timestamp, signature };
};

