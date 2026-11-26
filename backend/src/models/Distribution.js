import mongoose from 'mongoose';

const distributionSchema = new mongoose.Schema(
  {
    distributionId: {
      type: String,
      required: true,
      unique: true,
      trim: true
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
    reservationId: {
      type: String,
      default: null,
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
      default: 'general'
    },
    itemName: {
      type: String,
      default: ''
    },
    quantityDistributed: {
      type: Number,
      required: true,
      min: 1
    },
    unit: {
      type: String,
      default: 'units'
    },
    location: {
      type: String,
      default: 'Community Area'
    },
    notes: {
      type: String,
      default: ''
    },
    distributedAt: {
      type: Date,
      default: Date.now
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

distributionSchema.index({ volunteerId: 1, distributedAt: -1 });

distributionSchema.methods.toJSON = function () {
  const obj = this.toObject();
  obj.id = obj.distributionId || obj._id;
  delete obj.__v;
  return obj;
};

export const Distribution = mongoose.model('Distribution', distributionSchema);
export default Distribution;

