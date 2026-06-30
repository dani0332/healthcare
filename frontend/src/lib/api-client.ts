import axios, { AxiosError, type AxiosRequestConfig } from 'axios';

function normalizeApiBaseUrl(value: string | undefined) {
  const trimmed = value?.trim();
  if (!trimmed) {
    return '';
  }

  const normalized = trimmed.replace(/\/+$/, '');
  if (typeof window === 'undefined') {
    return normalized;
  }

  const isLoopbackHost = (hostname: string) => hostname === 'localhost' || hostname.startsWith('127.');
  const apiHostname = (() => {
    try {
      return new URL(normalized).hostname;
    } catch {
      return '';
    }
  })();
  const isBrowserLocal = isLoopbackHost(window.location.hostname);
  const pointsToLocalApi = isLoopbackHost(apiHostname);

  return pointsToLocalApi && !isBrowserLocal ? '' : normalized;
}

const apiBaseUrl = normalizeApiBaseUrl(process.env.NEXT_PUBLIC_API_URL) || '/api/v1';

export const API_BASE_URL = apiBaseUrl;

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
});

export class ApiError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

export function readApiMessage(payload: unknown): string | undefined {
  if (!payload || typeof payload !== 'object') {
    return undefined;
  }

  const record = payload as {
    message?: unknown;
    error?: unknown;
  };

  if (Array.isArray(record.message)) {
    const messages = record.message.filter((item): item is string => typeof item === 'string');
    if (messages.length > 0) {
      return messages.join(', ');
    }
  }

  if (typeof record.message === 'string') {
    return record.message;
  }

  if (typeof record.error === 'string') {
    return record.error;
  }

  return undefined;
}

export function getApiErrorMessage(error: unknown, fallback = 'Request failed.') {
  if (error instanceof ApiError) {
    if (error.status === 403 && error.message.toLowerCase().includes('view-only')) {
      return 'You have view-only access to this care profile. Ask an admin for editor access before making changes.';
    }

    return error.message;
  }

  if (typeof error === 'object' && error) {
    const record = error as {
      status?: unknown;
      message?: unknown;
      data?: unknown;
      error?: unknown;
      response?: { data?: unknown };
    };

    if (typeof record.message === 'string' && record.message.trim()) {
      if (record.status === 403 && record.message.toLowerCase().includes('view-only')) {
        return 'You have view-only access to this care profile. Ask an admin for editor access before making changes.';
      }

      return record.message;
    }

    const directMessage = readApiMessage(record.data) ?? readApiMessage(record.response?.data);
    if (directMessage) {
      if (record.status === 403 && directMessage.toLowerCase().includes('view-only')) {
        return 'You have view-only access to this care profile. Ask an admin for editor access before making changes.';
      }

      return directMessage;
    }
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return fallback;
}

function toApiError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<unknown>;
    const status = axiosError.response?.status ?? 500;
    const payload = axiosError.response?.data;
    const message = readApiMessage(payload) ?? axiosError.message ?? 'Request failed.';
    return new ApiError(message, status, payload);
  }

  if (error instanceof Error) {
    return new ApiError(error.message || 'Request failed.', 500, undefined);
  }

  return new ApiError('Request failed.', 500, undefined);
}

export async function apiRequest<T>(path: string, config?: AxiosRequestConfig): Promise<T> {
  try {
    const response = await apiClient.request<T>({
      url: path,
      method: config?.method ?? 'GET',
      ...config,
    });

    return response.data;
  } catch (error) {
    throw toApiError(error);
  }
}
