import axios, { type AxiosError } from 'axios';
import { useAuthStore } from '@/stores/authStore';

const API_URL = import.meta.env.VITE_API_URL || '/api';

// Track ongoing refresh to prevent concurrent refresh attempts
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: any) => void;
  reject: (error?: any) => void;
}> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: attach access token
api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().accessToken;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: refresh token on 401
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (typeof error.config & { _retry?: boolean }) | undefined;

    // Don't retry refresh when the failed request was the refresh endpoint (avoids loop → logout)
    const isRefreshRequest =
      originalRequest?.url?.includes('auth/refresh') ||
      originalRequest?.url?.includes('/refresh');

    // Only attempt refresh for 401 errors on non-refresh requests that haven't been retried
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isRefreshRequest
    ) {
      // If already refreshing, queue this request
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            return api(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = useAuthStore.getState().refreshToken;
      if (!refreshToken) {
        // No refresh token available - user needs to log in again
        isRefreshing = false;
        processQueue(new Error('No refresh token'), null);
        useAuthStore.getState().logout();
        window.location.href = '/login';
        return Promise.reject(error);
      }

      try {
        const response = await axios.post<{ success: boolean; data: { tokens: { accessToken: string; refreshToken: string } } }>(
          `${API_URL}/auth/refresh`,
          { refreshToken }
        );
        
        // Check response structure
        if (response.data?.success && response.data?.data?.tokens) {
          const { accessToken, refreshToken: newRefreshToken } = response.data.data.tokens;
          
          if (accessToken && newRefreshToken) {
            // Update tokens in store
            useAuthStore.getState().setTokens(accessToken, newRefreshToken);
            
            // Update the original request's authorization header
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${accessToken}`;
            }
            
            // Process queued requests
            isRefreshing = false;
            processQueue(null, accessToken);
            
            // Retry the original request with new token
            return api(originalRequest);
          }
        }
        
        // If response structure is invalid, treat as refresh failure
        throw new Error('Invalid refresh response structure');
      } catch (refreshError: any) {
        isRefreshing = false;
        
        // Only logout if refresh actually failed (not if it was a different error)
        // Check if it's a 401 (expired/invalid refresh token) or network error
        const isRefreshFailure = 
          refreshError?.response?.status === 401 ||
          refreshError?.response?.status === 400 ||
          !refreshError?.response; // Network error
        
        // Process queued requests with error
        processQueue(refreshError, null);
        
        if (isRefreshFailure) {
          useAuthStore.getState().logout();
          window.location.href = '/login';
        }
        
        return Promise.reject(refreshError);
      }
    }

    // 401 on refresh endpoint itself or no config: logout so user can sign in again
    if (error.response?.status === 401 && (isRefreshRequest || !originalRequest)) {
      useAuthStore.getState().logout();
      window.location.href = '/login';
    }

    return Promise.reject(error);
  }
);

export default api;
