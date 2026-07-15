import axios from 'axios';
import type {
  BaseQueryApi,
  BaseQueryFn,
} from '@reduxjs/toolkit/query';
import { apiClient, readApiMessage } from '@/lib/api-client';
import { authSlice } from '@/store/slices/authSlice';

export type AxiosBaseQueryArgs = {
  url: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  data?: unknown;
  params?: unknown;
  headers?: Record<string, string>;
};

export type AxiosBaseQueryError = {
  status: number;
  data: unknown;
  message: string;
};

const refreshableMethods = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

const nonRefreshableUrls = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-login',
  '/auth/resend-login-code',
  '/auth/verify-login-mfa',
  '/auth/refresh',
]);

function toError(error: unknown): AxiosBaseQueryError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 500;
    const data = error.response?.data;
    const message = readApiMessage(data) ?? error.message ?? 'Request failed.';
    return { status, data, message };
  }

  if (error instanceof Error) {
    return { status: 500, data: undefined, message: error.message || 'Request failed.' };
  }

  return { status: 500, data: undefined, message: 'Request failed.' };
}

let refreshPromise: Promise<void> | null = null;
const AUTH_SESSION_EXPIRED_EVENT = 'welluna:auth-session-expired';
const MANUAL_LOGOUT_STORAGE_KEY = 'welluna:manual-logout-started-at';
const MANUAL_LOGOUT_SUPPRESSION_MS = 15_000;

export function markManualLogoutStarted() {
  if (typeof window === 'undefined') {
    return;
  }

  window.sessionStorage.setItem(MANUAL_LOGOUT_STORAGE_KEY, String(Date.now()));
}

function isManualLogoutInProgress() {
  if (typeof window === 'undefined') {
    return false;
  }

  const rawValue = window.sessionStorage.getItem(MANUAL_LOGOUT_STORAGE_KEY);
  const startedAt = rawValue ? Number(rawValue) : NaN;

  if (!Number.isFinite(startedAt)) {
    return false;
  }

  if (Date.now() - startedAt <= MANUAL_LOGOUT_SUPPRESSION_MS) {
    return true;
  }

  window.sessionStorage.removeItem(MANUAL_LOGOUT_STORAGE_KEY);
  return false;
}

function notifySessionExpired() {
  if (typeof window === 'undefined') {
    return;
  }

  if (isManualLogoutInProgress()) {
    return;
  }

  window.dispatchEvent(new CustomEvent(AUTH_SESSION_EXPIRED_EVENT));
}

export function refreshAuthSession() {
  if (!refreshPromise) {
    refreshPromise = apiClient.post('/auth/refresh').then(() => undefined).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function refreshSession(api: BaseQueryApi) {
  await refreshAuthSession();

  if (api.signal.aborted) {
    throw new Error('Request cancelled.');
  }
}

export const axiosBaseQuery =
  (): BaseQueryFn<AxiosBaseQueryArgs, unknown, AxiosBaseQueryError> =>
  async (args, api) => {
    const method = args.method ?? 'GET';

    if (!refreshableMethods.has(method)) {
      return { error: { status: 405, data: undefined, message: 'Unsupported method.' } };
    }

    try {
      const response = await apiClient.request({
        url: args.url,
        method,
        data: args.data,
        params: args.params,
        headers: args.headers,
      });

      return { data: response.data };
    } catch (error) {
      const baseError = toError(error);

      if (baseError.status === 401 && !nonRefreshableUrls.has(args.url)) {
        try {
          await refreshSession(api);
          const retry = await apiClient.request({
            url: args.url,
            method,
            data: args.data,
            params: args.params,
            headers: args.headers,
          });

          return { data: retry.data };
        } catch (refreshError) {
          api.dispatch(authSlice.actions.clearSession());
          notifySessionExpired();
          return { error: toError(refreshError) };
        }
      }

      return { error: baseError };
    }
  };
