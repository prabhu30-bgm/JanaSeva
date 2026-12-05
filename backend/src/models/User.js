import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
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
      trim: true,
      unique: true,
      sparse: true
    },
    role: {
      type: String,
      enum: ['volunteer', 'admin', 'super_admin'],
      default: 'volunteer'
    },
    status: {
      type: String,
      enum: ['active', 'pending', 'suspended', 'inactive'],
      default: 'pending'
    },
    isContactVerified: {
      type: Boolean,
      default: false
    },
    emailVerified: {
      type: Boolean,
      default: false
    },
    verificationCode: {
      type: String,
      default: null
    },
    verificationExpires: {
      type: Date,
      default: null
    },
    resetPasswordToken: {
      type: String,
      default: null
    },
    resetPasswordExpires: {
      type: Date,
      default: null
    },
    volunteerId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true
    },
    points: {
      type: Number,
      default: 0
    },
    level: {
      type: String,
      default: 'Community Volunteer'
    },
    assignedHubs: {
      type: [String],
      default: []
    },
    tokenVersion: {
      type: Number,
      default: 0
    },
    avatar: {
      type: String,
      default: ''
    }
  },
  {
    timestamps: true
  }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash') || this.$locals?.skipPasswordHash) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
    next();
  } catch (err) {
    next(err);
  }
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  obj.id = obj._id;
  if (!obj.avatarUrl && obj.avatar) {
    obj.avatarUrl = obj.avatar;
  }
  delete obj.passwordHash;
  delete obj.verificationCode;
  delete obj.verificationExpires;
  delete obj.resetPasswordToken;
  delete obj.resetPasswordExpires;
  delete obj.tokenVersion;
  delete obj.__v;
  return obj;
};

export const User = mongoose.model('User', userSchema);
export default User;

