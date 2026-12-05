import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const DEV_FALLBACK_JWT = 'janaseva_jwt_access_secret_super_secure_key_2026_mca_project';
const DEV_FALLBACK_REFRESH = 'janaseva_jwt_refresh_secret_super_secure_key_2026_mca_project';

function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable is required in production.');
  }
  return DEV_FALLBACK_JWT;
}

function getJwtRefreshSecret() {
  if (process.env.JWT_REFRESH_SECRET) return process.env.JWT_REFRESH_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_REFRESH_SECRET environment variable is required in production.');
  }
  return DEV_FALLBACK_REFRESH;
}

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

export const generateAccessToken = (user) => {
  return jwt.sign(
    {
      id: user._id || user.id,
      email: user.email,
      role: user.role,
      volunteerId: user.volunteerId
    },
    getJwtSecret(),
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
    getJwtRefreshSecret(),
    { expiresIn: JWT_REFRESH_EXPIRES_IN }
  );
};

export const verifyAccessToken = (token) => {
  try {
    return jwt.verify(token, getJwtSecret());
  } catch (err) {
    return null;
  }
};

export const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, getJwtRefreshSecret());
  } catch (err) {
    return null;
  }
};

export const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
});

export const generateVerificationCode = (excludeCode = null) => {
  let code;
  do {
    // Generate cryptographically secure random 6-digit integer [100000, 999999]
    code = crypto.randomInt(100000, 1000000).toString();
  } while (excludeCode && code === String(excludeCode));
  return code;
};

export const generateQrIdentityPayload = (user) => {
  const secret = process.env.QR_SECRET;
  if (!secret) {
    throw new Error('QR_SECRET environment variable is missing.');
  }
  const timestamp = Date.now();
  const volunteerId = user.volunteerId || user._id?.toString() || user.id?.toString();
  const raw = `${volunteerId}:${timestamp}`;
  const signature = crypto.createHmac('sha256', secret).update(raw).digest('hex');
  return `JANASEVA:VOL:${volunteerId}:${timestamp}:${signature}`;
};

export const verifyQrIdentityPayload = (payload) => {
  if (!payload || typeof payload !== 'string') return null;
  const secret = process.env.QR_SECRET;
  if (!secret) {
    // Fail closed if QR_SECRET is missing. Do not fall back to default secret.
    return null;
  }

  const parts = payload.trim().split(':');
  if (parts.length !== 5 || parts[0] !== 'JANASEVA' || parts[1] !== 'VOL') {
    return null;
  }

  const volunteerId = parts[2];
  const timestamp = parseInt(parts[3], 10);
  const signature = parts[4];

  if (!volunteerId || isNaN(timestamp) || !signature) {
    return null;
  }

  // Check TTL: 30 days (reject expired or future timestamp)
  const QR_TTL_MS = 30 * 24 * 60 * 60 * 1000;
  if (Date.now() - timestamp > QR_TTL_MS || timestamp > Date.now() + 60000) {
    return null;
  }

  // Recompute HMAC over volunteerId and timestamp
  const raw = `${volunteerId}:${timestamp}`;
  const expectedSignature = crypto.createHmac('sha256', secret).update(raw).digest('hex');

  try {
    const sigBuffer = Buffer.from(signature, 'hex');
    const expectedBuffer = Buffer.from(expectedSignature, 'hex');

    if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
      return null;
    }
  } catch (err) {
    return null;
  }

  return { volunteerId, timestamp, signature };
};

