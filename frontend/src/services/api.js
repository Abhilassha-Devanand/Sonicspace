import axios from 'axios';
import { API_BASE_URL } from '../utils/constants.js';

let accessTokenRef = null;
let onUnauthorizedRef = null;
let refreshPromise = null;

export function setAccessToken(token) {
  accessTokenRef = token || null;
}

export function getAccessToken() {
  return accessTokenRef;
}

export function setUnauthorizedHandler(fn) {
  onUnauthorizedRef = fn;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (accessTokenRef) {
    config.headers.Authorization = `Bearer ${accessTokenRef}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;
    const code = error.response?.data?.code;
    const isAuthEndpoint =
      original?.url?.includes('/auth/login') ||
      original?.url?.includes('/auth/register') ||
      original?.url?.includes('/auth/refresh');

    if (
      status === 401 &&
      !original?._retry &&
      !isAuthEndpoint &&
      (code === 'TOKEN_EXPIRED' || code === 'AUTH_TOKEN_MISSING' || code === 'INVALID_TOKEN')
    ) {
      original._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = api
            .post('/auth/refresh')
            .then((res) => {
              const newToken = res.data?.data?.accessToken;
              setAccessToken(newToken);
              return res.data?.data;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const refreshed = await refreshPromise;
        if (refreshed?.accessToken) {
          original.headers.Authorization = `Bearer ${refreshed.accessToken}`;
          return api(original);
        }
      } catch {
        setAccessToken(null);
        onUnauthorizedRef?.();
      }
    }

    return Promise.reject(error);
  }
);

export async function fetchHealthStatus() {
  try {
    const response = await api.get('/health', {
      validateStatus: (status) => status === 200 || status === 503,
    });
    return {
      apiReachable: true,
      httpStatus: response.status,
      ...response.data,
    };
  } catch (error) {
    return {
      apiReachable: false,
      httpStatus: null,
      success: false,
      message: error.message || 'Backend API unreachable',
      data: {
        database: {
          status: 'unreachable',
          isConnected: false,
          database: null,
        },
      },
    };
  }
}
