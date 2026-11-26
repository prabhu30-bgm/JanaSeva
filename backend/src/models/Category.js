import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    categoryId: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    code: {
      type: String,
      required: true,
      trim: true
    },
    emoji: {
      type: String,
      default: '📦'
    },
    tagline: {
      type: String,
      default: ''
    },
    description: {
      type: String,
      default: ''
    },
    units: {
      type: [String],
      default: ['units']
    },
    defaultUnit: {
      type: String,
      default: 'units'
    },
    supportedHubCategoryKey: {
      type: String,
      default: ''
    },
    isActive: {
      type: Boolean,
      default: true
    },
    guidance: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    timestamps: true
  }
);

categorySchema.methods.toJSON = function () {
  const obj = this.toObject();
  obj.id = obj.categoryId || obj._id;
  delete obj.__v;
  return obj;
};

export const Category = mongoose.model('Category', categorySchema);
export default Category;

