import { verifyAccessToken } from '../utils/tokens.js';
import User from '../models/User.js';
import { errorResponse } from '../utils/response.js';

export const authenticateUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    let token = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.cookies && req.cookies.accessToken) {
      token = req.cookies.accessToken;
    }

    if (!token) {
      return errorResponse(res, 'Authentication required. No token provided.', 401, 'UNAUTHORIZED');
    }

    const decoded = verifyAccessToken(token);
    if (!decoded) {
      return errorResponse(res, 'Invalid or expired access token.', 401, 'TOKEN_EXPIRED');
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      return errorResponse(res, 'User no longer exists.', 401, 'USER_NOT_FOUND');
    }

    if (user.status === 'suspended') {
      return errorResponse(res, 'Your account has been suspended. Please contact administrator.', 403, 'ACCOUNT_SUSPENDED');
    }

    if (!user.isContactVerified || user.status === 'pending') {
      return errorResponse(res, 'Please verify your email address before accessing your account.', 403, 'EMAIL_NOT_VERIFIED');
    }

    req.user = user;
    next();
  } catch (err) {
    return errorResponse(res, 'Authentication verification failed.', 500, 'AUTH_ERROR');
  }
};

export const optionalAuthenticateUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    let token = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.cookies && req.cookies.accessToken) {
      token = req.cookies.accessToken;
    }

    if (token) {
      const decoded = verifyAccessToken(token);
      if (decoded) {
        const user = await User.findById(decoded.id);
        if (user && user.status !== 'suspended' && user.isContactVerified && user.status !== 'pending') {
          req.user = user;
        }
      }
    }
    next();
  } catch (err) {
    next();
  }
};

export const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return errorResponse(res, 'Authentication required.', 401, 'UNAUTHORIZED');
    }

    if (!roles.includes(req.user.role)) {
      return errorResponse(
        res,
        `Access denied. Requires one of roles: [${roles.join(', ')}]. Current role: ${req.user.role}`,
        403,
        'FORBIDDEN'
      );
    }

    next();
  };
};

export const requireVerified = (req, res, next) => {
  if (!req.user) {
    return errorResponse(res, 'Authentication required.', 401, 'UNAUTHORIZED');
  }

  if (!req.user.isContactVerified) {
    return errorResponse(res, 'Account contact verification required before proceeding.', 403, 'UNVERIFIED_ACCOUNT');
  }

  next();
};

