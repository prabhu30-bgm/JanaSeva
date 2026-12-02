import mongoose from 'mongoose';

const donationSchema = new mongoose.Schema(
  {
    donationId: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    volunteerId: {
      type: String,
      default: null,
      trim: true
    },
    donorName: {
      type: String,
      default: 'Community Donor',
      trim: true
    },
    hubId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true
    },
    category: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    },
    unit: {
      type: String,
      required: true,
      default: 'units'
    },
    itemDescription: {
      type: String,
      required: true,
      trim: true
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    status: {
      type: String,
      enum: ['pending', 'received', 'accepted', 'partially_accepted', 'rejected', 'processed'],
      default: 'received'
    },
    acceptedQuantity: {
      type: Number,
      default: 0,
      min: 0
    },
    rejectedQuantity: {
      type: Number,
      default: 0,
      min: 0
    },
    rejectionReason: {
      type: String,
      default: null
    },
    outcome: {
      type: String,
      enum: ['accepted', 'partially_accepted', 'rejected'],
      default: 'accepted'
    },
    idempotencyKey: {
      type: String,
      default: null
    },
    batchId: {
      type: String,
      default: null
    },
    receivedAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

donationSchema.index(
  { hubId: 1, userId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } }
  }
);

donationSchema.methods.toJSON = function () {
  const obj = this.toObject();
  obj.id = obj._id;
  delete obj.__v;
  return obj;
};

export const Donation = mongoose.model('Donation', donationSchema);
export default Donation;
