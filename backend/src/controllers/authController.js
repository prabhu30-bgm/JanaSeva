import crypto from 'crypto';
import User from '../models/User.js';
import PendingRegistration from '../models/PendingRegistration.js';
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
import { maskPhone, maskEmail } from '../services/smsService.js';
import {
  normalizeSingleEmail,
  sendVerificationEmail,
  sendPasswordResetEmail
} from '../services/emailService.js';
import { generateCryptoId } from '../utils/validators.js';

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_OTP_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const RESEND_COOLDOWN_SECONDS = 60;

function hashOtp(code) {
  const secret = process.env.OTP_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('OTP_SECRET or JWT_SECRET is required in production.');
    }
    return crypto.createHmac('sha256', 'janaseva_otp_hmac_secret').update(String(code).trim()).digest('hex');
  }
  return crypto.createHmac('sha256', secret).update(String(code).trim()).digest('hex');
}

function verifyHashedOtp(storedHash, providedCode) {
  if (!storedHash || !providedCode) return false;
  const providedHash = hashOtp(providedCode);
  const a = Buffer.from(String(storedHash), 'utf8');
  const b = Buffer.from(providedHash, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function timingSafeCodeMatch(storedCode, providedCode) {
  if (!storedCode || !providedCode) return false;
  const a = Buffer.from(String(storedCode), 'utf8');
  const b = Buffer.from(String(providedCode).trim(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export const register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      return errorResponse(res, 'Name, email, and password are required.', 400, 'VALIDATION_ERROR');
    }

    if (typeof password !== 'string' || password.length < 8) {
      return errorResponse(res, 'Password must be at least 8 characters long.', 400, 'WEAK_PASSWORD');
    }

    if (!phone) {
      return errorResponse(res, 'Mobile phone number is required.', 400, 'VALIDATION_ERROR');
    }

    const cleanEmail = normalizeSingleEmail(email);
    if (!cleanEmail) {
      return errorResponse(res, 'Please provide a valid single email address.', 400, 'INVALID_EMAIL');
    }
    const cleanPhone = phone.trim().replace(/\s+/g, '');
    const cleanDigits = cleanPhone.replace(/\D/g, '');
    if (cleanDigits.length < 10 || cleanDigits.length > 15) {
      return errorResponse(res, 'Please provide a valid 10-digit mobile phone number.', 400, 'INVALID_PHONE');
    }

    const formattedPhone = cleanPhone.startsWith('+') ? cleanPhone : `+91${cleanDigits.slice(-10)}`;
    const tenDigitSuffix = cleanDigits.slice(-10);

    // Purge any expired abandoned pending registrations for this email/phone
    await PendingRegistration.deleteMany({
      verificationExpires: { $lte: new Date() },
      $or: [
        { email: cleanEmail },
        { phone: formattedPhone },
        { phone: { $regex: tenDigitSuffix + '$' } }
      ]
    });

    // 1. Strict Uniqueness Check: Email must be unique across verified accounts and active pending registrations
    const [existingEmailUser, existingPendingEmail] = await Promise.all([
      User.findOne({ email: cleanEmail }),
      PendingRegistration.findOne({ email: cleanEmail })
    ]);
    if (existingEmailUser || existingPendingEmail) {
      return errorResponse(
        res,
        existingPendingEmail
          ? 'A verification code was already sent to this email address. Please complete OTP verification or resend the code.'
          : 'An account with this email address already exists. Please log in or use a different email address.',
        409,
        'EMAIL_EXISTS'
      );
    }

    // 2. Strict Uniqueness Check: Phone number must be unique across accounts and active pending registrations
    const phoneQuery = {
      $or: [
        { phone: formattedPhone },
        { phone: { $regex: tenDigitSuffix + '$' } }
      ]
    };
    const [existingPhoneUser, existingPendingPhone] = await Promise.all([
      User.findOne(phoneQuery),
      PendingRegistration.findOne(phoneQuery)
    ]);
    if (existingPhoneUser || existingPendingPhone) {
      return errorResponse(
        res,
        'An account with this mobile phone number is already registered. Each account requires a unique mobile number.',
        409,
        'PHONE_EXISTS'
      );
    }

    // Role is strictly set to 'volunteer' on registration. Admin self-assignment is blocked.
    const userRole = 'volunteer';

    // Generate initial cryptographically secure unique OTP and store only its HMAC hash (expires in 5 mins)
    const verificationCode = generateVerificationCode();
    const verificationCodeHash = hashOtp(verificationCode);
    const verificationExpires = new Date(Date.now() + OTP_TTL_MS);

    // Store pending registration temporarily (User account is NOT created until OTP is verified)
    const pending = new PendingRegistration({
      name: name.trim(),
      email: cleanEmail,
      passwordHash: password,
      phone: formattedPhone,
      role: userRole,
      verificationCodeHash,
      verificationExpires,
      otpAttempts: 0,
      lastOtpSentAt: new Date()
    });

    await pending.save();

    // Dispatch verification OTP strictly to the registered user's email address; roll back if dispatch fails
    try {
      const dispatchRes = await sendVerificationEmail(pending.email, verificationCode, pending.name);
      if (dispatchRes && dispatchRes.success === false) {
        throw new Error(dispatchRes.error || 'Verification email dispatch failed.');
      }
    } catch (dispatchErr) {
      await PendingRegistration.deleteOne({ _id: pending._id });
      return errorResponse(
        res,
        'Unable to send verification code to your email right now. Registration was rolled back.',
        503,
        'VERIFICATION_DISPATCH_FAILED'
      );
    }

    return successResponse(
      res,
      {
        requiresVerification: true,
        pendingRole: userRole,
        emailMasked: maskEmail(pending.email),
        phoneMasked: maskPhone(formattedPhone),
        otpExpiresAt: verificationExpires.toISOString(),
        otpExpiryMinutes: 5,
        resendCooldownSeconds: RESEND_COOLDOWN_SECONDS
      },
      `We've sent a verification code to your email (${maskEmail(pending.email)}). Code expires in 5 minutes.`,
      201
    );
  } catch (err) {
    next(err);
  }
};

export const verifyContact = async (req, res, next) => {
  try {
    const { email, phone, code, otp } = req.body;
    const submittedOtp = code ?? otp;

    if ((!email && !phone) || !submittedOtp) {
      return errorResponse(res, 'Email address and 6-digit OTP are required.', 400, 'VALIDATION_ERROR');
    }

    const query = {};
    if (email) {
      const cleanEmail = normalizeSingleEmail(email);
      if (!cleanEmail) {
        return errorResponse(res, 'Please provide a valid email address.', 400, 'INVALID_EMAIL');
      }
      query.email = cleanEmail;
    } else if (phone) {
      const cleanDigits = String(phone).replace(/\D/g, '').slice(-10);
      if (cleanDigits.length < 10) {
        return errorResponse(res, 'Please provide a valid 10-digit mobile phone number.', 400, 'INVALID_PHONE');
      }
      query.phone = { $regex: cleanDigits + '$' };
    }

    const pending = await PendingRegistration.findOne(query);
    if (pending) {
      if (email && phone && pending.phone) {
        const submittedDigits = String(phone).replace(/\D/g, '').slice(-10);
        const pendingDigits = String(pending.phone).replace(/\D/g, '').slice(-10);
        if (submittedDigits.length === 10 && pendingDigits.length === 10 && submittedDigits !== pendingDigits) {
          return errorResponse(res, 'Email and phone do not match the same registration.', 400, 'CONTACT_MISMATCH');
        }
      }

      if (pending.verificationExpires && pending.verificationExpires <= new Date()) {
        await PendingRegistration.deleteOne({ _id: pending._id });
        return errorResponse(
          res,
          'Verification code has expired (valid for 5 minutes). Please request a new code or register again.',
          400,
          'OTP_EXPIRED'
        );
      }

      if ((pending.otpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
        return errorResponse(
          res,
          'Maximum incorrect OTP attempts reached. Please resend a new verification code.',
          429,
          'OTP_ATTEMPTS_EXCEEDED'
        );
      }

      const isPendingCodeMatch = verifyHashedOtp(pending.verificationCodeHash, submittedOtp);
      if (!isPendingCodeMatch) {
        const updated = await PendingRegistration.findOneAndUpdate(
          { _id: pending._id },
          { $inc: { otpAttempts: 1 } },
          { new: true }
        );
        const attemptsUsed = updated?.otpAttempts || (pending.otpAttempts || 0) + 1;
        const remaining = Math.max(0, MAX_OTP_ATTEMPTS - attemptsUsed);

        if (remaining === 0) {
          return errorResponse(
            res,
            'Maximum incorrect OTP attempts reached. Please resend a new verification code.',
            429,
            'OTP_ATTEMPTS_EXCEEDED'
          );
        }

        return errorResponse(
          res,
          `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
          400,
          'INVALID_CODE'
        );
      }

      // Atomically consume the pending registration so concurrent requests cannot create duplicates
      const consumed = await PendingRegistration.findOneAndDelete({
        _id: pending._id,
        verificationCodeHash: pending.verificationCodeHash
      });
      if (!consumed) {
        return errorResponse(res, 'Invalid or expired verification code.', 400, 'INVALID_CODE');
      }

      const existingVerified = await User.findOne({
        $or: [{ email: consumed.email }, { phone: consumed.phone }]
      });
      if (existingVerified) {
        return errorResponse(res, 'An account with this email or mobile already exists.', 409, 'ACCOUNT_EXISTS');
      }

      let volunteerId = null;
      for (let attempt = 0; attempt < 5; attempt++) {
        const candidateId = generateCryptoId('VOL', 3);
        const exists = await User.exists({ volunteerId: candidateId });
        if (!exists) {
          volunteerId = candidateId;
          break;
        }
      }
      if (!volunteerId) {
        return errorResponse(res, 'Could not allocate a unique volunteer identifier. Please retry.', 503, 'ID_ALLOCATION_FAILED');
      }

      const newUser = new User({
        name: consumed.name,
        email: consumed.email,
        passwordHash: consumed.passwordHash,
        phone: consumed.phone,
        role: 'volunteer',
        status: 'active',
        isContactVerified: true,
        emailVerified: true,
        verificationCode: null,
        verificationExpires: null,
        volunteerId
      });
      newUser.$locals.skipPasswordHash = true;
      await newUser.save();

      const activity = new Activity({
        activityId: generateCryptoId('ACT'),
        userId: newUser._id,
        volunteerId: newUser.volunteerId,
        actionType: 'USER_REGISTERED',
        description: `New volunteer account verified & registered: ${newUser.name}`
      });
      await activity.save();
      emitActivity(activity);

      const accessToken = generateAccessToken(newUser);
      const refreshToken = generateRefreshToken(newUser);
      res.cookie('refreshToken', refreshToken, getCookieOptions());

      return successResponse(
        res,
        {
          user: newUser.toJSON(),
          accessToken
        },
        'Email verified and volunteer account created successfully. Welcome to JanaSeva!'
      );
    }

    // Backward-compatible fallback for any pre-existing unverified User rows
    const user = await User.findOne(query);
    if (!user) {
      return errorResponse(res, 'Pending registration or account not found.', 404, 'USER_NOT_FOUND');
    }

    // If caller supplied both email and phone, confirm they belong to the same account
    if (email && phone && user.phone) {
      const submittedDigits = String(phone).replace(/\D/g, '').slice(-10);
      const userDigits = String(user.phone).replace(/\D/g, '').slice(-10);
      if (submittedDigits.length === 10 && userDigits.length === 10 && submittedDigits !== userDigits) {
        return errorResponse(res, 'Email and phone do not match the same account.', 400, 'CONTACT_MISMATCH');
      }
    }

    const isCodeExpired = Boolean(user.verificationExpires && user.verificationExpires < new Date());
    if (isCodeExpired) {
      user.verificationCode = null;
      user.verificationExpires = null;
      await user.save();
      return errorResponse(res, 'Verification code has expired. Please request a new code.', 400, 'INVALID_CODE');
    }

    const isCodeMatch = timingSafeCodeMatch(user.verificationCode, submittedOtp);
    if (!isCodeMatch) {
      return errorResponse(res, 'Invalid or expired verification code.', 400, 'INVALID_CODE');
    }

    user.isContactVerified = true;
    user.emailVerified = true;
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
      const cleanEmail = normalizeSingleEmail(email);
      if (!cleanEmail) {
        return errorResponse(res, 'Please provide a valid email address.', 400, 'INVALID_EMAIL');
      }
      query.email = cleanEmail;
    } else if (phone) {
      const cleanDigits = String(phone).replace(/\D/g, '').slice(-10);
      if (cleanDigits.length < 10) {
        return errorResponse(res, 'Please provide a valid 10-digit mobile phone number.', 400, 'INVALID_PHONE');
      }
      query.phone = { $regex: cleanDigits + '$' };
    }

    const pending = await PendingRegistration.findOne(query);
    if (pending) {
      if (pending.lastOtpSentAt) {
        const elapsedMs = Date.now() - new Date(pending.lastOtpSentAt).getTime();
        if (elapsedMs < RESEND_COOLDOWN_MS) {
          const retryAfterSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
          return errorResponse(
            res,
            `Please wait ${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'} before requesting a new verification code.`,
            429,
            'RESEND_COOLDOWN'
          );
        }
      }

      const previousCodeHash = pending.verificationCodeHash;
      const previousExpires = pending.verificationExpires;
      const previousAttempts = pending.otpAttempts;
      const previousLastSentAt = pending.lastOtpSentAt;

      let verificationCode = generateVerificationCode();
      let verificationCodeHash = hashOtp(verificationCode);
      if (verificationCodeHash === previousCodeHash) {
        verificationCode = generateVerificationCode(verificationCode);
        verificationCodeHash = hashOtp(verificationCode);
      }

      const newExpiry = new Date(Date.now() + OTP_TTL_MS);
      pending.verificationCodeHash = verificationCodeHash;
      pending.verificationExpires = newExpiry;
      pending.otpAttempts = 0;
      pending.lastOtpSentAt = new Date();
      await pending.save();

      const dispatchRes = await sendVerificationEmail(pending.email, verificationCode, pending.name);
      if (!dispatchRes || dispatchRes.success === false) {
        pending.verificationCodeHash = previousCodeHash;
        pending.verificationExpires = previousExpires;
        pending.otpAttempts = previousAttempts;
        pending.lastOtpSentAt = previousLastSentAt;
        await pending.save();
        return errorResponse(
          res,
          'Unable to send verification code to your email right now. Please retry.',
          503,
          'VERIFICATION_DISPATCH_FAILED'
        );
      }

      return successResponse(
        res,
        {
          emailMasked: maskEmail(pending.email),
          phoneMasked: maskPhone(pending.phone),
          otpExpiresAt: newExpiry.toISOString(),
          otpExpiryMinutes: 5,
          resendCooldownSeconds: RESEND_COOLDOWN_SECONDS
        },
        `A fresh 6-digit verification code has been sent to your email (${maskEmail(pending.email)}). Code expires in 5 minutes.`
      );
    }

    const user = await User.findOne(query);
    if (!user) {
      return errorResponse(res, 'Pending registration or account not found. Please register again.', 404, 'USER_NOT_FOUND');
    }

    if (user.isContactVerified) {
      return errorResponse(res, 'This email address is already verified. Please sign in.', 400, 'ALREADY_VERIFIED');
    }

    // Generate a fresh cryptographically secure unique OTP guaranteed to differ from previous
    const previousCode = user.verificationCode;
    const previousExpires = user.verificationExpires;
    const verificationCode = generateVerificationCode(previousCode);
    user.verificationCode = verificationCode;
    user.verificationExpires = new Date(Date.now() + OTP_TTL_MS);
    await user.save();

    // Dispatch verification OTP via Email strictly to the account owner's registered email address
    const dispatchRes = await sendVerificationEmail(user.email, verificationCode, user.name);
    if (!dispatchRes || dispatchRes.success === false) {
      user.verificationCode = previousCode;
      user.verificationExpires = previousExpires;
      await user.save();
      return errorResponse(
        res,
        'Unable to send verification code to your email right now. Please retry.',
        503,
        'VERIFICATION_DISPATCH_FAILED'
      );
    }

    return successResponse(
      res,
      {
        emailMasked: maskEmail(user.email),
        phoneMasked: maskPhone(user.phone),
        otpExpiresAt: user.verificationExpires.toISOString(),
        otpExpiryMinutes: 5,
        resendCooldownSeconds: RESEND_COOLDOWN_SECONDS
      },
      `A fresh 6-digit verification code has been sent to your email (${maskEmail(user.email)}). Code expires in 5 minutes.`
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

    if (!user.isContactVerified || user.status === 'pending') {
      return errorResponse(
        res,
        'Please verify your email address with the OTP before logging in.',
        403,
        'EMAIL_NOT_VERIFIED'
      );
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

    const cleanEmail = normalizeSingleEmail(email);
    if (!cleanEmail) {
      return errorResponse(res, 'Please provide a valid email address.', 400, 'INVALID_EMAIL');
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      // Don't disclose whether email exists for security
      return successResponse(res, null, 'If that email exists, password reset instructions have been dispatched.');
    }

    const resetToken = generateVerificationCode();
    user.resetPasswordToken = hashOtp(resetToken);
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000); // 30 min
    await user.save();

    const mailRes = await sendPasswordResetEmail(user.email, resetToken, user.name);
    if (mailRes && mailRes.success === false) {
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      await user.save();
      return errorResponse(res, 'Unable to send password reset email right now. Please try again later.', 503, 'RESET_DISPATCH_FAILED');
    }

    return successResponse(
      res,
      null,
      'If that email exists, a password reset security code has been sent to your email.'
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

    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return errorResponse(res, 'New password must be at least 8 characters long.', 400, 'WEAK_PASSWORD');
    }

    const cleanEmail = normalizeSingleEmail(email);
    if (!cleanEmail) {
      return errorResponse(res, 'Please provide a valid email address.', 400, 'INVALID_EMAIL');
    }

    const trimmedToken = String(token).trim();
    const hashedToken = hashOtp(trimmedToken);

    const user = await User.findOne({
      email: cleanEmail,
      resetPasswordToken: hashedToken,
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
    if (!qrPayload || typeof qrPayload !== 'string') {
      return errorResponse(res, 'QR payload is required.', 400, 'VALIDATION_ERROR');
    }

    const parsed = verifyQrIdentityPayload(qrPayload);
    let identifier = parsed?.volunteerId;

    if (!identifier) {
      // Plain volunteerId/userId lookup is allowed ONLY if caller is already authenticated as that same user or an admin
      if (!req.user || qrPayload.includes(':')) {
        return errorResponse(res, 'Invalid or expired signed QR identity pass.', 401, 'INVALID_QR_SIGNATURE');
      }
      const trimmedId = qrPayload.trim();
      const isCallerAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
      const isSelf =
        (req.user.volunteerId && req.user.volunteerId.toUpperCase() === trimmedId.toUpperCase()) ||
        req.user._id.toString() === trimmedId;
      if (!isCallerAdmin && !isSelf) {
        return errorResponse(res, 'Access denied: please scan your signed QR code.', 403, 'FORBIDDEN');
      }
      identifier = trimmedId;
    }

    const user = await User.findOne({
      $or: [
        { volunteerId: identifier },
        { _id: identifier.match(/^[0-9a-fA-F]{24}$/) ? identifier : null }
      ]
    });

    if (!user) {
      return errorResponse(res, 'Volunteer identity not recognized.', 404, 'VOLUNTEER_NOT_FOUND');
    }

    if (user.status === 'suspended') {
      return errorResponse(res, 'Volunteer identity pass is suspended.', 403, 'VOLUNTEER_SUSPENDED');
    }

    const isEligible = user.status === 'active' && Boolean(user.isContactVerified);
    const kioskToken = isEligible ? generateAccessToken(user) : null;

    return successResponse(res, {
      user: {
        id: user._id,
        volunteerId: user.volunteerId || user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status
      },
      id: user._id,
      volunteerId: user.volunteerId || user._id,
      name: user.name,
      status: user.status,
      isEligibleForOperations: isEligible,
      statusMessage: isEligible
        ? 'Volunteer identity verified and eligible for Hub operations.'
        : 'Account verification is pending. Complete verification before Hub operations.',
      kioskToken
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

