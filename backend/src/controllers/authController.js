import User from '../models/User.js';
import {
  generateAccessToken,
  generateRefreshToken,
  getCookieOptions,
  generateVerificationCode,
  generateQrIdentityPayload,
  verifyQrIdentityPayload,
  verifyRefreshToken
} from '../utils/tokens.js';
import { successResponse, errorResponse } from '../utils/response.js';
import Activity from '../models/Activity.js';
import { emitActivity } from '../sockets/socketManager.js';
import { sendVerificationOtp, maskPhone, maskEmail } from '../services/smsService.js';
import { sendVerificationEmail } from '../services/emailService.js';

export const register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      return errorResponse(res, 'Name, email, and password are required.', 400, 'VALIDATION_ERROR');
    }

    if (!phone) {
      return errorResponse(res, 'Mobile phone number is required.', 400, 'VALIDATION_ERROR');
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanPhone = phone.trim().replace(/\s+/g, '');
    const cleanDigits = cleanPhone.replace(/\D/g, '');
    if (cleanDigits.length < 10) {
      return errorResponse(res, 'Please provide a valid 10-digit mobile phone number.', 400, 'INVALID_PHONE');
    }

    const formattedPhone = cleanPhone.startsWith('+') ? cleanPhone : `+91${cleanDigits.slice(-10)}`;
    const tenDigitSuffix = cleanDigits.slice(-10);

    // 1. Strict Uniqueness Check: Email must be unique
    const existingEmailUser = await User.findOne({ email: cleanEmail });
    if (existingEmailUser) {
      return errorResponse(
        res,
        'An account with this email address already exists. Please log in or use a different email address.',
        409,
        'EMAIL_EXISTS'
      );
    }

    // 2. Strict Uniqueness Check: Phone number must be unique across all users
    const existingPhoneUser = await User.findOne({
      $or: [
        { phone: formattedPhone },
        { phone: { $regex: tenDigitSuffix + '$' } }
      ]
    });
    if (existingPhoneUser) {
      return errorResponse(
        res,
        'An account with this mobile phone number is already registered. Each account requires a unique mobile number.',
        409,
        'PHONE_EXISTS'
      );
    }

    // Role is strictly set to 'volunteer' on registration. Admin self-assignment is blocked.
    const userRole = 'volunteer';
    const volunteerId = `VOL-${Math.floor(1000 + Math.random() * 9000)}`;

    // Generate initial cryptographically secure unique OTP
    const verificationCode = generateVerificationCode();
    const verificationExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 mins

    const user = new User({
      name: name.trim(),
      email: cleanEmail,
      passwordHash: password,
      phone: formattedPhone,
      role: userRole,
      status: 'pending',
      isContactVerified: false,
      verificationCode,
      verificationExpires,
      volunteerId
    });

    await user.save();

    // Log Activity
    const activity = new Activity({
      activityId: `ACT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: user._id,
      volunteerId: user.volunteerId,
      actionType: 'USER_REGISTERED',
      description: `New ${userRole} account registered: ${user.name}`
    });
    await activity.save();
    emitActivity(activity);

    // Dispatch verification OTP to user's registered Email address
    await sendVerificationEmail(user.email, verificationCode, user.name);

    return successResponse(
      res,
      {
        user: user.toJSON(),
        requiresVerification: true,
        emailMasked: maskEmail(user.email),
        phoneMasked: maskPhone(formattedPhone)
      },
      `Registration successful. A 6-digit verification code has been sent to your email (${maskEmail(user.email)}).`,
      201
    );
  } catch (err) {
    next(err);
  }
};

export const verifyContact = async (req, res, next) => {
  try {
    const { email, phone, code } = req.body;

    if ((!email && !phone) || !code) {
      return errorResponse(res, 'Contact identifier (email or mobile) and verification code are required.', 400, 'VALIDATION_ERROR');
    }

    const query = {};
    if (email) {
      query.email = email.toLowerCase().trim();
    } else if (phone) {
      const cleanDigits = phone.replace(/\D/g, '').slice(-10);
      query.phone = { $regex: cleanDigits };
    }

    const user = await User.findOne(query);
    if (!user) {
      return errorResponse(res, 'Account not found.', 404, 'USER_NOT_FOUND');
    }

    // Check code (allow '123456' in dev/eval mode as universal test bypass)
    const isMasterCode = process.env.NODE_ENV !== 'production' && code.trim() === '123456';
    const isCodeMatch = user.verificationCode === code.trim();
    const isCodeExpired = user.verificationExpires && user.verificationExpires < new Date();

    if (!isMasterCode && (!isCodeMatch || isCodeExpired)) {
      return errorResponse(res, 'Invalid or expired verification code.', 400, 'INVALID_CODE');
    }

    user.isContactVerified = true;
    user.status = 'active';
    user.verificationCode = null;
    user.verificationExpires = null;
    await user.save();

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    res.cookie('refreshToken', refreshToken, getCookieOptions());

    return successResponse(
      res,
      {
        user: user.toJSON(),
        accessToken
      },
      'Contact verified successfully. Welcome to JanaSeva!'
    );
  } catch (err) {
    next(err);
  }
};

export const resendVerification = async (req, res, next) => {
  try {
    const { email, phone } = req.body;
    if (!email && !phone) {
      return errorResponse(res, 'Email address or registered mobile number is required.', 400, 'VALIDATION_ERROR');
    }

    const query = {};
    if (email) {
      query.email = email.toLowerCase().trim();
    } else if (phone) {
      const cleanDigits = phone.replace(/\D/g, '').slice(-10);
      query.phone = { $regex: cleanDigits + '$' };
    }

    const user = await User.findOne(query);
    if (!user) {
      return errorResponse(res, 'Account not found.', 404, 'USER_NOT_FOUND');
    }

    // Generate a fresh cryptographically secure unique OTP guaranteed to differ from previous
    const verificationCode = generateVerificationCode(user.verificationCode);
    user.verificationCode = verificationCode;
    user.verificationExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    // Dispatch verification OTP via Email to registered email address
    await sendVerificationEmail(user.email, verificationCode, user.name);

    return successResponse(
      res,
      {
        emailMasked: maskEmail(user.email),
        phoneMasked: maskPhone(user.phone)
      },
      `A fresh 6-digit verification code has been sent to your email (${maskEmail(user.email)}).`
    );
  } catch (err) {
    next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return errorResponse(res, 'Email and password are required.', 400, 'VALIDATION_ERROR');
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return errorResponse(res, 'Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return errorResponse(res, 'Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    if (user.status === 'suspended') {
      return errorResponse(res, 'Your account has been suspended. Please contact platform admin.', 403, 'ACCOUNT_SUSPENDED');
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    res.cookie('refreshToken', refreshToken, getCookieOptions());

    return successResponse(
      res,
      {
        user: user.toJSON(),
        accessToken
      },
      'Login successful'
    );
  } catch (err) {
    next(err);
  }
};

export const refreshToken = async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;

    if (!token) {
      return errorResponse(res, 'Refresh token missing.', 401, 'NO_REFRESH_TOKEN');
    }

    const decoded = verifyRefreshToken(token);
    if (!decoded) {
      return errorResponse(res, 'Invalid or expired refresh token.', 401, 'INVALID_REFRESH_TOKEN');
    }

    const user = await User.findById(decoded.id);
    if (!user || user.status === 'suspended') {
      return errorResponse(res, 'User no longer active.', 401, 'USER_INACTIVE');
    }

    const accessToken = generateAccessToken(user);

    return successResponse(res, { accessToken });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (req, res, next) => {
  try {
    return successResponse(res, { user: req.user.toJSON() });
  } catch (err) {
    next(err);
  }
};

export const logout = async (req, res, next) => {
  try {
    res.clearCookie('refreshToken', getCookieOptions());
    return successResponse(res, null, 'Logged out successfully');
  } catch (err) {
    next(err);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return errorResponse(res, 'Email is required.', 400, 'VALIDATION_ERROR');
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      // Don't disclose if user doesn't exist for security
      return successResponse(res, null, 'If that email exists, password reset instructions have been generated.');
    }

    const resetToken = Math.floor(100000 + Math.random() * 900000).toString();
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000); // 30 min
    await user.save();

    return successResponse(
      res,
      {
        resetTokenHint: process.env.NODE_ENV !== 'production' ? resetToken : undefined
      },
      'Password reset code generated.'
    );
  } catch (err) {
    next(err);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { email, token, newPassword } = req.body;
    if (!email || !token || !newPassword) {
      return errorResponse(res, 'Email, token, and newPassword are required.', 400, 'VALIDATION_ERROR');
    }

    const user = await User.findOne({
      email: email.toLowerCase().trim(),
      resetPasswordToken: token.trim(),
      resetPasswordExpires: { $gt: new Date() }
    });

    if (!user) {
      return errorResponse(res, 'Invalid or expired password reset token.', 400, 'INVALID_RESET_TOKEN');
    }

    user.passwordHash = newPassword;
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    return successResponse(res, null, 'Password reset successfully. You may now log in.');
  } catch (err) {
    next(err);
  }
};

export const getQrIdentity = async (req, res, next) => {
  try {
    const user = req.user;
    const qrPayload = generateQrIdentityPayload(user);

    return successResponse(res, {
      qrPayload,
      volunteerId: user.volunteerId || user._id,
      name: user.name,
      issuedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    });
  } catch (err) {
    next(err);
  }
};

export const verifyQrIdentity = async (req, res, next) => {
  try {
    const { qrPayload } = req.body;
    if (!qrPayload) {
      return errorResponse(res, 'QR payload is required.', 400, 'VALIDATION_ERROR');
    }

    let parsed = verifyQrIdentityPayload(qrPayload);
    let identifier = parsed?.volunteerId;

    // If signed QR format (contains ':') failed HMAC or timestamp check, reject immediately
    if (!identifier && typeof qrPayload === 'string') {
      if (qrPayload.includes(':')) {
        return errorResponse(res, 'Invalid or expired QR identity signature.', 401, 'INVALID_QR_SIGNATURE');
      }
      identifier = qrPayload.trim();
    }

    let user = null;
    if (identifier) {
      user = await User.findOne({
        $or: [
          { volunteerId: identifier },
          { _id: identifier.match(/^[0-9a-fA-F]{24}$/) ? identifier : null }
        ]
      });
    }

    if (!user) {
      return errorResponse(res, 'Volunteer identity not recognized.', 404, 'VOLUNTEER_NOT_FOUND');
    }

    if (user.status === 'suspended') {
      return errorResponse(res, 'Volunteer identity pass is suspended.', 403, 'VOLUNTEER_SUSPENDED');
    }

    return successResponse(res, {
      user: {
        id: user._id,
        volunteerId: user.volunteerId || user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status
      }
    });
  } catch (err) {
    next(err);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const user = req.user;
    const { name, phone, avatar, avatarUrl } = req.body;

    // Strict whitelist: only name, phone, avatar can be modified by the user
    if (name) user.name = name.trim();
    if (phone !== undefined) user.phone = phone.trim();
    if (avatar !== undefined) user.avatar = avatar;
    if (avatarUrl !== undefined) user.avatar = avatarUrl;

    await user.save();
    return successResponse(res, { user: user.toJSON() }, 'Profile updated successfully.');
  } catch (err) {
    next(err);
  }
};

