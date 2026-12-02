import mongoose from 'mongoose';

const reservationSchema = new mongoose.Schema(
  {
    reservationId: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    volunteerId: {
      type: String,
      required: true,
      trim: true
    },
    volunteerName: {
      type: String,
      default: ''
    },
    hubId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true
    },
    hubName: {
      type: String,
      default: ''
    },
    batchId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true
    },
    itemName: {
      type: String,
      required: true
    },
    category: {
      type: String,
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    },
    distributedQuantity: {
      type: Number,
      default: 0,
      min: 0
    },
    unit: {
      type: String,
      required: true,
      default: 'units'
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'ready', 'collected', 'cancelled', 'expired'],
      default: 'confirmed'
    },
    collectionToken: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    qrToken: {
      type: String,
      default: function () {
        return this.collectionToken;
      }
    },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000)
    },
    collectedAt: {
      type: Date,
      default: null
    },
    cancelledAt: {
      type: Date,
      default: null
    },
    cancellationReason: {
      type: String,
      default: null
    },
    idempotencyKey: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true
  }
);

reservationSchema.index({ volunteerId: 1, status: 1 });
reservationSchema.index({ hubId: 1, status: 1 });
reservationSchema.index(
  { userId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } }
  }
);

reservationSchema.methods.toJSON = function () {
  const obj = this.toObject();
  obj.id = obj.reservationId || obj._id;
  obj.deadline = obj.expiresAt;
  obj.itemDescription = obj.itemName;
  delete obj.__v;
  return obj;
};

export const Reservation = mongoose.model('Reservation', reservationSchema);
export default Reservation;
