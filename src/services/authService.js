import apiClient, { setMemoryToken } from './api';

export const authService = {
  async register(data) {
    try {
      const res = await apiClient.post('/auth/register', data);
      return res.data;
    } catch (err) {
      if (!err.response || err.code === 'ERR_NETWORK') {
        const networkError = new Error('Authentication server is currently unavailable. Please check your backend connection.');
        networkError.response = {
          data: {
            error: {
              message: 'Authentication server is currently unavailable. Please verify the backend API is running.'
            }
          }
        };
        throw networkError;
      }
      throw err;
    }
  },

  async verifyContact(data) {
    try {
      const payload = {
        ...data,
        otp: data?.otp || data?.code
      };
      const res = await apiClient.post('/auth/verify-otp', payload);
      if (res.data?.data?.accessToken) {
        localStorage.setItem('janaseva_has_session', '1');
        setMemoryToken(res.data.data.accessToken);
      }
      return res.data;
    } catch (err) {
      if (!err.response || err.code === 'ERR_NETWORK') {
        const networkError = new Error('Verification server is currently unavailable. Please verify the backend API is running.');
        networkError.response = {
          data: {
            error: {
              message: 'Verification server is currently unavailable. Please verify the backend API is running.'
            }
          }
        };
        throw networkError;
      }
      throw err;
    }
  },

  async resendVerification(identifier) {
    try {
      const payload = typeof identifier === 'object'
        ? identifier
        : identifier?.includes('@')
          ? { email: identifier }
          : { phone: identifier };
      const res = await apiClient.post('/auth/resend-otp', payload);
      return res.data;
    } catch (err) {
      if (!err.response || err.code === 'ERR_NETWORK') {
        throw new Error('Verification service is currently unavailable.');
      }
      throw err;
    }
  },

  async login(email, password) {
    try {
      const res = await apiClient.post('/auth/login', { email, password });
      if (res.data?.data?.accessToken) {
        localStorage.setItem('janaseva_has_session', '1');
        setMemoryToken(res.data.data.accessToken);
      }
      return res.data;
    } catch (err) {
      if (!err.response || err.code === 'ERR_NETWORK') {
        const error = new Error('Authentication server is currently unreachable. Please ensure the backend is running.');
        error.response = {
          data: {
            error: {
              message: 'Authentication server is unreachable. Please ensure the JanaSeva API server is active.'
            }
          }
        };
        throw error;
      }
      throw err;
    }
  },

  async getMe() {
    try {
      const res = await apiClient.get('/auth/me');
      return res.data?.data?.user || null;
    } catch (err) {
      return null;
    }
  },

  async logout() {
    localStorage.removeItem('janaseva_has_session');
    try {
      await apiClient.post('/auth/logout');
    } catch (e) {
      // ignore
    } finally {
      setMemoryToken(null);
      localStorage.removeItem('janaseva_user');
      localStorage.removeItem('janaseva_admin');
    }
  },

  async forgotPassword(email) {
    const res = await apiClient.post('/auth/forgot-password', { email });
    return res.data;
  },

  async resetPassword(data) {
    const res = await apiClient.post('/auth/reset-password', data);
    return res.data;
  },

  async getQrIdentity() {
    try {
      const res = await apiClient.get('/auth/qr-identity');
      return res.data?.data || null;
    } catch (err) {
      return null;
    }
  },

  async updateProfile(data) {
    const res = await apiClient.patch('/auth/profile', data);
    return res.data?.data?.user;
  }
};

export default authService;
