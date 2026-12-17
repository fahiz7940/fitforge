import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { useAuth } from './auth';
import type { Me } from './types';

export const API_BASE = import.meta.env.VITE_API_URL ?? '/api/v1';

export const api = axios.create({ baseURL: API_BASE, withCredentials: true, timeout: 90_000 });

api.interceptors.request.use((cfg) => {
  const token = useAuth.getState().accessToken;
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

let refreshing: Promise<string | null> | null = null;

/** Single-flight refresh: concurrent 401s share one /auth/refresh call. */
export function refreshSession(): Promise<string | null> {
  if (!refreshing) {
    refreshing = axios
      .post<{ accessToken: string; user: Me }>(`${API_BASE}/auth/refresh`, {}, { withCredentials: true })
      .then((r) => {
        useAuth.getState().setSession(r.data.accessToken, r.data.user);
        return r.data.accessToken;
      })
      .catch(() => {
        useAuth.getState().clear();
        return null;
      })
      .finally(() => {
        setTimeout(() => (refreshing = null), 0);
      });
  }
  return refreshing;
}

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const cfg = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
    const isAuthCall = cfg?.url?.includes('/auth/');
    if (error.response?.status === 401 && cfg && !cfg._retried && !isAuthCall) {
      cfg._retried = true;
      const token = await refreshSession();
      if (token) {
        cfg.headers.Authorization = `Bearer ${token}`;
        return api(cfg);
      }
    }
    return Promise.reject(error);
  },
);

export interface ApiErrorShape {
  message: string;
  code?: string;
  fields?: Record<string, string[] | undefined>;
  status?: number;
}

/** Normalises any thrown value into a user-facing message (+ field errors when present). */
export function apiError(err: unknown): ApiErrorShape {
  if (axios.isAxiosError(err)) {
    if (!err.response) return { message: navigator.onLine ? 'Can’t reach the server. Try again in a moment.' : 'You’re offline. Check your connection.' };
    const e = (err.response.data as { error?: ApiErrorShape })?.error;
    return { message: e?.message ?? 'Something went wrong', code: e?.code, fields: e?.fields, status: err.response.status };
  }
  return { message: err instanceof Error ? err.message : 'Something went wrong' };
}
