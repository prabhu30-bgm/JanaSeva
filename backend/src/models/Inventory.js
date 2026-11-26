import mongoose from 'mongoose';

const inventorySchema = new mongoose.Schema(
  {
    batchId: {
      type: String,
      required: [true, 'batchId is required'],
      unique: true,
      trim: true,
      uppercase: true
    },
    hubId: {
      type: String,
      required: [true, 'hubId is required'],
      trim: true,
      uppercase: true
    },
    category: {
      type: String,
      required: [true, 'category is required'],
      lowercase: true,
      trim: true
    },
    itemName: {
      type: String,
      required: [true, 'itemName is required'],
      trim: true
    },
    description: {
      type: String,
      default: ''
    },
    qtyTotal: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },
    qtyAvailable: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },
    qtyReserved: {
      type: Number,
      default: 0,
      min: 0
    },
    qtyDistributed: {
      type: Number,
      default: 0,
      min: 0
    },
    unit: {
      type: String,
      required: true,
      default: 'units'
    },
    expiryDate: {
      type: Date,
      default: null
    },
    storageLocker: {
      type: String,
      default: 'Bay A-1'
    },
    isPerishable: {
      type: Boolean,
      default: false
    },
    dietaryType: {
      type: String,
      default: 'General'
    },
    donorInfo: {
      type: String,
      default: 'Community Donor'
    },
    status: {
      type: String,
      enum: ['available', 'reserved', 'depleted', 'expired', 'damaged', 'disputed'],
      default: 'available'
    }
  },
  {
    timestamps: true
  }
);

inventorySchema.index({ hubId: 1, category: 1, status: 1 });
inventorySchema.index({ qtyAvailable: 1 });

inventorySchema.methods.toJSON = function () {
  const obj = this.toObject();
  obj.id = obj._id;
  delete obj.__v;
  return obj;
};

export const Inventory = mongoose.model('Inventory', inventorySchema);
export default Inventory;

