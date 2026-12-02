import mongoose from 'mongoose';

const settingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'platform_config'
    },
    geofenceRadiusKm: {
      type: Number,
      default: 3.0,
      min: 0.5,
      max: 100
    },
    maxActiveReservations: {
      type: Number,
      default: 3,
      min: 1,
      max: 50
    },
    reservationHoldHours: {
      type: Number,
      default: 24,
      min: 1,
      max: 168
    },
    otpExpiryMinutes: {
      type: Number,
      default: 15,
      min: 1,
      max: 60
    },
    openHours: {
      type: String,
      default: '08:00 AM'
    },
    closeHours: {
      type: String,
      default: '08:00 PM'
    },
    maintenanceMode: {
      type: Boolean,
      default: false
    },
    publicStatsEnabled: {
      type: Boolean,
      default: true
    },
    socketSyncEnabled: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

settingSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj._id;
  delete obj.__v;
  delete obj.key;
  return obj;
};

export const Setting = mongoose.model('Setting', settingSchema);
export default Setting;
