import mongoose from 'mongoose';

const hubSchema = new mongoose.Schema(
  {
    hubId: {
      type: String,
      required: [true, 'hubId is required'],
      unique: true,
      uppercase: true,
      trim: true
    },
    name: {
      type: String,
      required: [true, 'Hub name is required'],
      trim: true
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true
    },
    locality: {
      type: String,
      default: '',
      trim: true
    },
    coordinatorName: {
      type: String,
      default: 'JanaSeva Operations Team',
      trim: true
    },
    city: {
      type: String,
      default: 'Bengaluru',
      trim: true
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
        default: [77.6245, 12.9352]
      }
    },
    lat: {
      type: Number,
      default: 12.9352
    },
    lng: {
      type: Number,
      default: 77.6245
    },
    capacity: {
      type: Number,
      default: 500
    },
    currentOccupancy: {
      type: Number,
      default: 0
    },
    operatingStatus: {
      type: String,
      enum: ['active', 'maintenance', 'inactive'],
      default: 'active'
    },
    operatingHours: {
      type: String,
      default: '08:00 AM - 08:00 PM'
    },
    contactPhone: {
      type: String,
      default: '+91 80 2553 0001'
    },
    managerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    categories: {
      type: [String],
      default: ['food', 'clothing', 'books', 'medical']
    },
    image: {
      type: String,
      default: ''
    }
  },
  {
    timestamps: true
  }
);

hubSchema.index({ location: '2dsphere' });

hubSchema.methods.toJSON = function () {
  const obj = this.toObject();
  obj.id = obj._id;
  obj.status = obj.operatingStatus || 'active';
  obj.supportedCategories = obj.categories || ['food', 'clothing', 'books', 'medical'];
  if (obj.location?.coordinates) {
    obj.lng = obj.location.coordinates[0];
    obj.lat = obj.location.coordinates[1];
  }
  delete obj.__v;
  return obj;
};

export const Hub = mongoose.model('Hub', hubSchema);
export default Hub;
