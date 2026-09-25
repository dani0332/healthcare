import axios from 'axios';
import type { BaseQueryFn } from '@reduxjs/toolkit/query';
import { apiClient, readApiMessage } from '@/lib/api-client';
import { adminAuthSlice } from '@/store/slices/adminAuthSlice';
import type { AxiosBaseQueryArgs, AxiosBaseQueryError } from './axios-base-query';

/**
 * Admin-side twin of `axiosBaseQuery`.
 *
 * It exists because the refresh endpoint differs: a 401 on an admin call must be retried
 * against `/admin/auth/refresh`, which rotates the `wa_admin_*` cookies. Sending it to the
 * end-user `/auth/refresh` would either fail or, worse, silently refresh the wrong session.
 */

const ADMIN_SESSION_EXPIRED_EVENT = 'welluna:admin-session-expired';

/** Endpoints that must not trigger a refresh-and-retry — a 401 from these is the answer. */
const NON_REFRESHABLE_URLS = new Set([
  '/admin/auth/login',
  '/admin/auth/login/mfa',
  '/admin/auth/logout',
  '/admin/auth/refresh',
  '/admin/auth/mfa/enroll',
  '/admin/auth/mfa/confirm',
]);

function toError(error: unknown): AxiosBaseQueryError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 500;
    const data = error.response?.data;
    return { status, data, message: readApiMessage(data) ?? error.message ?? 'Request failed.' };
  }

  if (error instanceof Error) {
    return { status: 500, data: undefined, message: error.message || 'Request failed.' };
  }

  return { status: 500, data: undefined, message: 'Request failed.' };
}

let adminRefreshPromise: Promise<void> | null = null;

/** Shared so concurrent 401s produce one refresh, not one per in-flight request. */
export function refreshAdminSession() {
  if (!adminRefreshPromise) {
    adminRefreshPromise = apiClient
      .post('/admin/auth/refresh')
      .then(() => undefined)
      .finally(() => {
        adminRefreshPromise = null;
      });
  }

  return adminRefreshPromise;
}

export function notifyAdminSessionExpired() {
  if (typeof window === 'undefined') {
    return;
  }

  window.dispatchEvent(new CustomEvent(ADMIN_SESSION_EXPIRED_EVENT));
}

export function onAdminSessionExpired(handler: () => void) {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  window.addEventListener(ADMIN_SESSION_EXPIRED_EVENT, handler);
  return () => window.removeEventListener(ADMIN_SESSION_EXPIRED_EVENT, handler);
}

export const adminBaseQuery = (): BaseQueryFn<AxiosBaseQueryArgs, unknown, AxiosBaseQueryError> => async (args, api) => {
  const method = args.method ?? 'GET';

  const send = () =>
    apiClient.request({
      url: args.url,
      method,
      data: args.data,
      params: args.params,
      headers: args.headers,
    });

  try {
    const response = await send();
    return { data: response.data };
  } catch (error) {
    const baseError = toError(error);

    if (baseError.status !== 401 || NON_REFRESHABLE_URLS.has(args.url)) {
      return { error: baseError };
    }

    try {
      await refreshAdminSession();

      if (api.signal.aborted) {
        return { error: { status: 499, data: undefined, message: 'Request cancelled.' } };
      }

      const retry = await send();
      return { data: retry.data };
    } catch (refreshError) {
      api.dispatch(adminAuthSlice.actions.clearAdminSession());
      notifyAdminSessionExpired();
      return { error: toError(refreshError) };
    }
  }
};
