/**
 * JanaSeva Baseline Fixtures & Clean Fallbacks
 * 
 * Clean, baseline fixtures initialized with completely empty states.
 * Real API calls will populate these when the backend database is connected.
 * Absolutely no dummy, mock, sample, or placeholder records.
 */

export const DEV_HUBS = [];

export const DEV_AVAILABLE_INVENTORY = [];

export const DEV_VOLUNTEER_USER = null;

export const DEV_ADMIN_USER = null;

export const DEV_PUBLIC_STATS = {
  totalResourcesRedistributed: 0,
  activeHubs: 0,
  verifiedVolunteers: 0,
  completedDistributions: 0,
  availableStock: 0
};

export const DEV_DASHBOARD_DATA = {
  volunteer: null,
  metrics: {
    resourcesContributed: 0,
    donationsSubmitted: 0,
    collectionsCompleted: 0,
    distributionsRecorded: 0
  },
  activeReservations: [],
  recentActivities: []
};

export const DEV_RESERVATIONS = [];

export const DEV_COLLECTED_ITEMS = [];

export const DEV_DISTRIBUTIONS = [];

export const DEV_NOTIFICATIONS = [];

export const DEV_ADMIN_USERS = [];

export const DEV_ADMIN_APPROVALS = [];
