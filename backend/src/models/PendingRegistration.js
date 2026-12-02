import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const pendingRegistrationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required']
    },
    phone: {
      type: String,
      required: [true, 'Phone is required'],
      unique: true,
      trim: true
    },
    role: {
      type: String,
      enum: ['volunteer'],
      default: 'volunteer'
    },
    verificationCodeHash: {
      type: String,
      required: true
    },
    verificationExpires: {
      type: Date,
      required: true
    },
    otpAttempts: {
      type: Number,
      default: 0
    },
    lastOtpSentAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

// Automatically expire abandoned unverified registrations after verificationExpires passes
pendingRegistrationSchema.index({ verificationExpires: 1 }, { expireAfterSeconds: 0 });

pendingRegistrationSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash') || /^\$2[aby]\$\d{2}\$.{53}$/.test(this.passwordHash)) {
    return next();
  }
  try {
    const salt = await bcrypt.genSalt(10);
    this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
    next();
  } catch (err) {
    next(err);
  }
});

export const PendingRegistration = mongoose.model('PendingRegistration', pendingRegistrationSchema);
export default PendingRegistration;
