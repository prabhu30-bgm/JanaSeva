import Hub from '../models/Hub.js';
import Inventory from '../models/Inventory.js';
import Reservation from '../models/Reservation.js';
import Donation from '../models/Donation.js';
import User from '../models/User.js';
import Distribution from '../models/Distribution.js';
import { successResponse, errorResponse } from '../utils/response.js';
import { releaseExpiredReservations } from '../services/reservationService.js';
import { parseStrictPositiveInt } from '../utils/validators.js';

export const getHubs = async (req, res, next) => {
  try {
    const { status, category, search, lat, lng, radius } = req.query;
    const filter = {};

    if (status && status !== 'all') {
      filter.operatingStatus = status;
    }

    if (category && category !== 'all') {
      filter.categories = category.toLowerCase();
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { address: { $regex: search, $options: 'i' } },
        { city: { $regex: search, $options: 'i' } },
        { hubId: { $regex: search, $options: 'i' } }
      ];
    }

    // Radius search in kilometers (accepts radius or radiusKm)
    const effectiveRadius = radius || req.query.radiusKm;
    let radiusApplied = false;
    if (lat && lng && effectiveRadius) {
      const parsedLat = parseFloat(lat);
      const parsedLng = parseFloat(lng);
      const radiusInKm = parseFloat(effectiveRadius);

      if (!isNaN(parsedLat) && !isNaN(parsedLng) && !isNaN(radiusInKm)) {
        const radiusInRadians = radiusInKm / 6378.1;
        filter.location = {
          $geoWithin: {
            $centerSphere: [[parsedLng, parsedLat], radiusInRadians]
          }
        };
        radiusApplied = true;
      }
    }

    let hubs = await Hub.find(filter).sort({ createdAt: -1 });

    // If radius filtering yields 0 hubs, gracefully fall back to all hubs matching remaining filters
    if (hubs.length === 0 && radiusApplied) {
      const fallbackFilter = { ...filter };
      delete fallbackFilter.location;
      hubs = await Hub.find(fallbackFilter).sort({ createdAt: -1 });
    }

    const total = hubs.length;

    // Haversine distance calculator in km
    const haversineKm = (lat1, lon1, lat2, lon2) => {
      const R = 6371;
      const dLat = ((lat2 - lat1) * Math.PI) / 180;
      const dLon = ((lon2 - lon1) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
          Math.cos((lat2 * Math.PI) / 180) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return Math.round(R * c * 10) / 10;
    };

    const formattedHubs = hubs.map((h) => {
      const json = h.toJSON();
      if (lat && lng && json.lat && json.lng) {
        json.distanceKm = haversineKm(parseFloat(lat), parseFloat(lng), json.lat, json.lng);
      }
      return json;
    });

    if (lat && lng) {
      formattedHubs.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    }

    return successResponse(res, {
      hubs: formattedHubs,
      total
    });
  } catch (err) {
    next(err);
  }
};

export const getHubDetails = async (req, res, next) => {
  try {
    const { hubId } = req.params;
    const upperId = hubId.toUpperCase();

    const hub = await Hub.findOne({
      $or: [
        { hubId: upperId },
        { _id: hubId.match(/^[0-9a-fA-F]{24}$/) ? hubId : null }
      ]
    });

    if (!hub) {
      return errorResponse(res, `Hub point not found: ${hubId}`, 404, 'HUB_NOT_FOUND');
    }

    return successResponse(res, { hub: hub.toJSON() });
  } catch (err) {
    next(err);
  }
};

export const createHub = async (req, res, next) => {
  try {
    const {
      hubId,
      name,
      address,
      locality,
      coordinatorName,
      city,
      lat,
      lng,
      capacity,
      operatingStatus,
      operatingHours,
      contactPhone,
      categories
    } = req.body;

    if (!name || !address) {
      return errorResponse(res, 'Name and address are required.', 400, 'VALIDATION_ERROR');
    }

    const finalHubId = (hubId || `HUB-${Date.now().toString().slice(-4)}`).toUpperCase().trim();

    const existing = await Hub.findOne({ hubId: finalHubId });
    if (existing) {
      return errorResponse(res, `A hub with code ${finalHubId} already exists.`, 409, 'HUB_EXISTS');
    }

    if (lat === undefined || lat === null || lng === undefined || lng === null) {
      return errorResponse(res, 'Valid geographic coordinates (lat and lng) are required.', 400, 'VALIDATION_ERROR');
    }

    const parsedLng = Number(lng);
    const parsedLat = Number(lat);
    if (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90 || !Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180) {
      return errorResponse(res, 'Coordinates must be valid finite latitude (-90..90) and longitude (-180..180).', 400, 'INVALID_COORDINATES');
    }

    const parsedCapacity = capacity !== undefined ? parseStrictPositiveInt(capacity, { min: 1, max: 100000 }) : 500;
    if (parsedCapacity === null) {
      return errorResponse(res, 'Capacity must be a strict positive integer.', 400, 'INVALID_CAPACITY');
    }

    const hub = new Hub({
      hubId: finalHubId,
      name: name.trim(),
      address: address.trim(),
      locality: locality ? locality.trim() : (address.split(',')[1] || '').trim(),
      coordinatorName: coordinatorName ? coordinatorName.trim() : 'JanaSeva Operations Team',
      city: city ? city.trim() : 'Bengaluru',
      location: {
        type: 'Point',
        coordinates: [parsedLng, parsedLat]
      },
      lat: parsedLat,
      lng: parsedLng,
      capacity: parsedCapacity,
      operatingStatus: operatingStatus || 'active',
      operatingHours: typeof operatingHours === 'string' ? operatingHours : '08:00 AM - 08:00 PM',
      contactPhone: contactPhone || '+91 80 2553 0001',
      categories: categories || ['food', 'cloth', 'books', 'other']
    });

    await hub.save();
    return successResponse(res, { hub: hub.toJSON() }, 'Hub created successfully', 201);
  } catch (err) {
    next(err);
  }
};

export const updateHub = async (req, res, next) => {
  try {
    const { hubId } = req.params;
    const upperId = hubId.toUpperCase();
    const hub = await Hub.findOne({
      $or: [
        { hubId: upperId },
        { _id: hubId.match(/^[0-9a-fA-F]{24}$/) ? hubId : null }
      ]
    });

    if (!hub) {
      return errorResponse(res, `Hub point not found: ${hubId}`, 404, 'HUB_NOT_FOUND');
    }

    const {
      name,
      address,
      locality,
      coordinatorName,
      city,
      lat,
      lng,
      capacity,
      operatingStatus,
      operatingHours,
      contactPhone,
      categories
    } = req.body;

    if (name) hub.name = name.trim();
    if (address) hub.address = address.trim();
    if (locality) hub.locality = locality.trim();
    if (coordinatorName) hub.coordinatorName = coordinatorName.trim();
    if (city) hub.city = city.trim();
    if (operatingStatus) hub.operatingStatus = operatingStatus;
    if (operatingHours) {
      hub.operatingHours = typeof operatingHours === 'string' ? operatingHours : `${operatingHours?.open || '08:00 AM'} - ${operatingHours?.close || '08:00 PM'}`;
    }
    if (contactPhone) hub.contactPhone = contactPhone;
    if (capacity !== undefined) {
      const parsedCap = parseStrictPositiveInt(capacity, { min: 1, max: 100000 });
      if (parsedCap === null) {
        return errorResponse(res, 'Capacity must be a strict positive integer.', 400, 'INVALID_CAPACITY');
      }
      hub.capacity = parsedCap;
    }
    if (categories) hub.categories = categories;

    if (lat !== undefined || lng !== undefined) {
      const currentLng = hub.location?.coordinates?.[0] ?? hub.lng;
      const currentLat = hub.location?.coordinates?.[1] ?? hub.lat;
      const newLng = lng !== undefined ? Number(lng) : currentLng;
      const newLat = lat !== undefined ? Number(lat) : currentLat;
      if (!Number.isFinite(newLat) || newLat < -90 || newLat > 90 || !Number.isFinite(newLng) || newLng < -180 || newLng > 180) {
        return errorResponse(res, 'Coordinates must be valid finite latitude (-90..90) and longitude (-180..180).', 400, 'INVALID_COORDINATES');
      }
      hub.location = {
        type: 'Point',
        coordinates: [newLng, newLat]
      };
      hub.lng = newLng;
      hub.lat = newLat;
    }

    await hub.save();
    return successResponse(res, { hub: hub.toJSON() }, 'Hub updated successfully');
  } catch (err) {
    next(err);
  }
};

export const deleteHub = async (req, res, next) => {
  try {
    const { hubId } = req.params;
    const upperId = hubId.toUpperCase();
    const existingHub = await Hub.findOne({
      $or: [
        { hubId: upperId },
        { _id: hubId.match(/^[0-9a-fA-F]{24}$/) ? hubId : null }
      ]
    });

    if (!existingHub) {
      return errorResponse(res, `Hub point not found: ${hubId}`, 404, 'HUB_NOT_FOUND');
    }

    const [activeResCount, activeInvCount, distCount, donCount] = await Promise.all([
      Reservation.countDocuments({ hubId: existingHub.hubId, status: { $in: ['pending', 'confirmed', 'ready'] } }),
      Inventory.countDocuments({ hubId: existingHub.hubId, $or: [{ qtyAvailable: { $gt: 0 } }, { qtyReserved: { $gt: 0 } }] }),
      Distribution.countDocuments({ hubId: existingHub.hubId }),
      Donation.countDocuments({ hubId: existingHub.hubId })
    ]);

    if (activeResCount > 0 || activeInvCount > 0 || distCount > 0 || donCount > 0) {
      return errorResponse(
        res,
        `Cannot delete Hub "${existingHub.name}": active reservations (${activeResCount}), inventory batches (${activeInvCount}), distributions (${distCount}), or donations (${donCount}) still exist. Set status to inactive instead.`,
        409,
        'HUB_HAS_OPERATIONAL_RECORDS'
      );
    }

    await Hub.deleteOne({ _id: existingHub._id });
    return successResponse(res, null, `Hub ${existingHub.name} deleted successfully`);
  } catch (err) {
    next(err);
  }
};

export const getHubInventory = async (req, res, next) => {
  try {
    // Proactively release any expired holds before querying hub inventory
    await releaseExpiredReservations();

    const { hubId } = req.params;
    const upperId = hubId.toUpperCase();

    const now = new Date();
    const items = await Inventory.find({
      hubId: upperId,
      qtyAvailable: { $gt: 0 },
      status: { $in: ['available', 'reserved'] },
      $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }]
    }).sort({ createdAt: -1 });

    return successResponse(res, {
      hubId: upperId,
      items: items.map((i) => i.toJSON())
    });
  } catch (err) {
    next(err);
  }
};

export const getAllAvailableInventory = async (req, res, next) => {
  try {
    // Proactively release any expired holds before querying consolidated inventory
    await releaseExpiredReservations();

    const { category, search, hubId } = req.query;
    const now = new Date();
    const andConditions = [
      { $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }] }
    ];

    const filter = {
      qtyAvailable: { $gt: 0 },
      status: { $in: ['available', 'reserved'] },
      $and: andConditions
    };

    if (category && category !== 'all') {
      filter.category = category.toLowerCase();
    }

    if (hubId && hubId !== 'all') {
      filter.hubId = hubId.toUpperCase();
    }

    if (search) {
      andConditions.push({
        $or: [
          { itemName: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { batchId: { $regex: search, $options: 'i' } }
        ]
      });
    }

    const items = await Inventory.find(filter).sort({ createdAt: -1 });

    return successResponse(res, {
      items: items.map((i) => i.toJSON())
    });
  } catch (err) {
    next(err);
  }
};

export const getBatchDetails = async (req, res, next) => {
  try {
    await releaseExpiredReservations();

    const { batchId } = req.params;
    const upperBatch = batchId.toUpperCase();

    const batch = await Inventory.findOne({ batchId: upperBatch });
    if (!batch) {
      return errorResponse(res, `Batch ${batchId} not found.`, 404, 'BATCH_NOT_FOUND');
    }

    const hub = await Hub.findOne({ hubId: batch.hubId });
    const batchJson = batch.toJSON();
    if (hub) {
      batchJson.hubName = hub.name;
      batchJson.hubAddress = hub.address;
    }

    return successResponse(res, { batch: batchJson });
  } catch (err) {
    next(err);
  }
};

export const getPublicStats = async (req, res, next) => {
  try {
    await releaseExpiredReservations();

    // 1. Active hubs
    const activeHubs = await Hub.countDocuments({ operatingStatus: 'active' });

    // 2. Verified volunteers
    const verifiedVolunteers = await User.countDocuments({
      role: 'volunteer',
      isContactVerified: true,
      status: 'active'
    });

    const now = new Date();

    // 3. Available stock (strictly exclude expired or non-available inventory)
    const stockAgg = await Inventory.aggregate([
      {
        $match: {
          qtyAvailable: { $gt: 0 },
          status: { $in: ['available', 'reserved'] },
          $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }]
        }
      },
      { $group: { _id: null, totalAvailable: { $sum: '$qtyAvailable' } } }
    ]);
    const availableStock = stockAgg[0]?.totalAvailable || 0;

    // 4. Completed distributions & total redistributed (strictly exclude cancelled/pending)
    const distAgg = await Distribution.aggregate([
      {
        $match: {
          $or: [{ status: 'completed' }, { status: { $exists: false } }]
        }
      },
      {
        $group: {
          _id: null,
          totalDistCount: { $sum: 1 },
          totalUnits: { $sum: '$quantityDistributed' }
        }
      }
    ]);
    const completedDistributions = distAgg[0]?.totalDistCount || 0;
    const totalResourcesRedistributed = distAgg[0]?.totalUnits || 0;

    return successResponse(res, {
      stats: {
        totalResourcesRedistributed,
        activeHubs,
        verifiedVolunteers,
        completedDistributions,
        availableStock
      }
    });
  } catch (err) {
    next(err);
  }
};

