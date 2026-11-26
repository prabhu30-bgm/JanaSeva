import apiClient from './api';

export const hubService = {
  /**
   * Discover hubs with radius, category, status, and search filters
   */
  async getHubs(params = {}) {
    try {
      const res = await apiClient.get('/hubs', { params });
      if (res.data?.data) {
        return {
          hubs: res.data.data.hubs || [],
          total: res.data.data.total ?? (res.data.data.hubs?.length || 0)
        };
      }
      return { hubs: [], total: 0 };
    } catch (err) {
      return { hubs: [], total: 0 };
    }
  },

  /**
   * Get single hub details
   */
  async getHubDetails(hubId) {
    try {
      const res = await apiClient.get(`/hubs/${hubId}`);
      return res.data?.data?.hub || null;
    } catch {
      return null;
    }
  },

  /**
   * Get authoritative available inventory for a hub
   */
  async getHubInventory(hubId) {
    try {
      const res = await apiClient.get(`/hubs/${hubId}/inventory`);
      return res.data?.data || { hubId, items: [] };
    } catch (err) {
      return {
        hubId,
        items: []
      };
    }
  },

  /**
   * Get all authoritative in-stock inventory items across all active hubs
   */
  async getAllAvailableInventory(params = {}) {
    try {
      const res = await apiClient.get('/hubs/inventory/all', { params });
      return res.data?.data?.items || [];
    } catch (err) {
      return [];
    }
  },

  /**
   * Get single batch details by batchId
   */
  async getBatchDetails(batchId) {
    try {
      const res = await apiClient.get(`/hubs/inventory/batch/${batchId}`);
      return res.data?.data?.batch || null;
    } catch (err) {
      return null;
    }
  },

  /**
   * Get verified aggregate public impact statistics
   */
  async getPublicStats() {
    try {
      const res = await apiClient.get('/hubs/stats/public');
      return res.data?.data?.stats || {
        totalResourcesRedistributed: 0,
        activeHubs: 0,
        verifiedVolunteers: 0,
        completedDistributions: 0,
        availableStock: 0
      };
    } catch (err) {
      return {
        totalResourcesRedistributed: 0,
        activeHubs: 0,
        verifiedVolunteers: 0,
        completedDistributions: 0,
        availableStock: 0
      };
    }
  }
};

export default hubService;
