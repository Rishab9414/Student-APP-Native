import axios, { AxiosError } from 'axios';
import { APP_CONFIG } from '@/config/environment';
import { tokenStore } from './tokenStore';

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

interface FastApiErrorPayload {
  detail?: string | Array<{ loc?: (string | number)[]; msg?: string; type?: string }>;
}

export const apiClient = axios.create({
  baseURL: APP_CONFIG.apiBaseUrl,
  timeout: APP_CONFIG.apiTimeoutMs,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(
  async (config) => {
    const [token, campusId] = await Promise.all([
      tokenStore.getAccessToken(),
      tokenStore.getCampusId(),
    ]);

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (campusId && /^\d+$/.test(campusId)) {
      config.headers['X-Campus-ID'] = campusId;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<FastApiErrorPayload>) => {
    if (!error.response) {
      return Promise.reject(
        new Error(
          `Cannot reach API server (${APP_CONFIG.apiBaseUrl}). Check server/proxy & CORS.`
        )
      );
    }
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') {
      return Promise.reject(new Error(detail));
    }
    if (Array.isArray(detail) && detail.length > 0) {
      const firstMsg = detail[0]?.msg ?? 'Validation error';
      return Promise.reject(new Error(firstMsg));
    }
    return Promise.reject(error);
  }
);
