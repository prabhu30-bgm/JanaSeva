import Hub from '../models/Hub.js';
import Inventory from '../models/Inventory.js';
import User from '../models/User.js';
import Distribution from '../models/Distribution.js';
import { successResponse, errorResponse } from '../utils/response.js';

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
      }
    }

    const hubs = await Hub.find(filter).sort({ createdAt: -1 });
    const total = await Hub.countDocuments(filter);

    return successResponse(res, {
      hubs: hubs.map((h) => h.toJSON()),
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

    const parsedLng = lng !== undefined ? parseFloat(lng) : 77.6245;
    const parsedLat = lat !== undefined ? parseFloat(lat) : 12.9352;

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
      capacity: capacity ? parseInt(capacity, 10) : 500,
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
    if (capacity !== undefined) hub.capacity = parseInt(capacity, 10);
    if (categories) hub.categories = categories;

    if (lat !== undefined || lng !== undefined) {
      const currentLng = hub.location?.coordinates?.[0] || 77.6245;
      const currentLat = hub.location?.coordinates?.[1] || 12.9352;
      const newLng = lng !== undefined ? parseFloat(lng) : currentLng;
      const newLat = lat !== undefined ? parseFloat(lat) : currentLat;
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
    const hub = await Hub.findOneAndDelete({
      $or: [
        { hubId: upperId },
        { _id: hubId.match(/^[0-9a-fA-F]{24}$/) ? hubId : null }
      ]
    });

    if (!hub) {
      return errorResponse(res, `Hub point not found: ${hubId}`, 404, 'HUB_NOT_FOUND');
    }

    return successResponse(res, null, `Hub ${hub.name} deleted successfully`);
  } catch (err) {
    next(err);
  }
};

export const getHubInventory = async (req, res, next) => {
  try {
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
    const { category, search, hubId } = req.query;
    const now = new Date();
    const filter = {
      qtyAvailable: { $gt: 0 },
      status: { $in: ['available', 'reserved'] },
      $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }]
    };

    if (category && category !== 'all') {
      filter.category = category.toLowerCase();
    }

    if (hubId && hubId !== 'all') {
      filter.hubId = hubId.toUpperCase();
    }

    if (search) {
      filter.$or = [
        { itemName: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { batchId: { $regex: search, $options: 'i' } }
      ];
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
    const { batchId } = req.params;
    const upperBatch = batchId.toUpperCase();

    const batch = await Inventory.findOne({ batchId: upperBatch });
    if (!batch) {
      return errorResponse(res, `Batch ${batchId} not found.`, 404, 'BATCH_NOT_FOUND');
    }

    return successResponse(res, { batch: batch.toJSON() });
  } catch (err) {
    next(err);
  }
};

export const getPublicStats = async (req, res, next) => {
  try {
    // 1. Active hubs
    const activeHubs = await Hub.countDocuments({ operatingStatus: 'active' });

    // 2. Verified volunteers
    const verifiedVolunteers = await User.countDocuments({
      role: 'volunteer',
      isContactVerified: true,
      status: 'active'
    });

    // 3. Available stock
    const stockAgg = await Inventory.aggregate([
      { $match: { qtyAvailable: { $gt: 0 } } },
      { $group: { _id: null, totalAvailable: { $sum: '$qtyAvailable' } } }
    ]);
    const availableStock = stockAgg[0]?.totalAvailable || 0;

    // 4. Completed distributions & total redistributed
    const distAgg = await Distribution.aggregate([
      {
        $group: {
          _id: null,
          totalDistCount: { $sum: 1 },
          totalUnits: { $sum: '$quantityDistributed' }
        }
      }
    ]);
    const completedDistributions = distAgg[0]?.totalDistCount || 0;

    // Fallback: also count inventory items distributed
    const invDistAgg = await Inventory.aggregate([
      { $group: { _id: null, totalDistributed: { $sum: '$qtyDistributed' } } }
    ]);
    const invDistributed = invDistAgg[0]?.totalDistributed || 0;
    const totalResourcesRedistributed = Math.max(distAgg[0]?.totalUnits || 0, invDistributed);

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

