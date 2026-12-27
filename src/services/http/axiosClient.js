// src/services/http/axiosClient.js
import axios from 'axios';
import { useAuthStore } from '../auth/auth.store';

const axiosClient = axios.create({
  baseURL: import.meta.env.APP_API_URL || 'https://www.profmse.com/nizamhr/api/hr/v1',
  //  DON'T set global Content-Type here
  // headers: {
  //   'Content-Type': 'application/json',
  // },
});

// Request interceptor
axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');

    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }

    // 🔍 If not explicitly set, let axios decide Content-Type:
    // - For plain objects: application/json
    // - For FormData: multipart/form-data with boundary
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor
axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config || {};
    const status = error.response?.status;

    //  get auth state from zustand store
    const { isAuthenticated, clearAuth } = useAuthStore.getState();
    const token = localStorage.getItem('accessToken');

    //  PUBLIC / LOGGED-OUT CASE
    // If user is NOT authenticated, don't try refresh and don't redirect on 401.
    // This covers your /employees/apply public form (even if some old token is still in localStorage).
    if (status === 401 && !isAuthenticated) {
      return Promise.reject(error);
    }

    //  AUTHENTICATED CASE – handle refresh
    if (status === 401 && isAuthenticated && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshBase =
          import.meta.env.APP_API_URL || 'https://www.nizamhr.com/backend/api/hr/v1';

        const response = await axios.post(
          `${refreshBase}/refresh`,
          {},
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const { token: newToken } = response.data;
        localStorage.setItem('accessToken', newToken);

        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${newToken}`;

        return axiosClient(originalRequest);
      } catch (refreshError) {
        // Refresh failed → clear auth & redirect
        clearAuth();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    //  Any remaining 401s for authenticated users (e.g. refresh also failed)
    if (status === 401 && isAuthenticated) {
      clearAuth();
      window.location.href = '/login';
    }

    return Promise.reject(error);
  }
);

export default axiosClient;
