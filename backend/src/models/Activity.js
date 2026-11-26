import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema(
  {
    activityId: {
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
    hubId: {
      type: String,
      default: null,
      uppercase: true,
      trim: true
    },
    actionType: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      required: true,
      trim: true
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    timestamps: true
  }
);

activitySchema.index({ volunteerId: 1, createdAt: -1 });
activitySchema.index({ hubId: 1, createdAt: -1 });
activitySchema.index({ createdAt: -1 });

activitySchema.methods.toJSON = function () {
  const obj = this.toObject();
  obj.id = obj.activityId || obj._id;
  delete obj.__v;
  return obj;
};

export const Activity = mongoose.model('Activity', activitySchema);
export default Activity;

