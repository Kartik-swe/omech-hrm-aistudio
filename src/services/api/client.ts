/**
 * Central API Client for Omech HRM Backend
 * All backend HTTP requests pass through this module exclusively.
 */

import { API_BASE, SEC_KEY } from '../../config/api';
import { StoredAuthSession } from '../../types';

export const SESSION_STORAGE_KEY = 'omech_session';

export interface ApiResponseEnvelope<T = any> {
  msgId: number;
  msg: T;
}

export interface ApiTablesResponse {
  T0?: any[];
  T1?: any[];
  T2?: any[];
  [key: string]: any;
}

export class ApiError extends Error {
  msgId: number;

  constructor(msgId: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.msgId = msgId;
  }
}

interface ApiClientHandlers {
  onErrorToast?: (message: string) => void;
  onUnauthorized?: () => void;
}

let handlers: ApiClientHandlers = {};

export function registerApiHandlers(nextHandlers: ApiClientHandlers) {
  handlers = nextHandlers;
}

export function readStoredSession(): StoredAuthSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAuthSession;
    if (!parsed?.token || !parsed?.user) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredSession(session: StoredAuthSession): void {
  sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export function clearStoredSession(): void {
  sessionStorage.removeItem(SESSION_STORAGE_KEY);
}

interface RequestOptions {
  skipAuth?: boolean;
  silent?: boolean;
}

function getAuthHeaders(skipAuth?: boolean): Record<string, string> {
  if (skipAuth) return {};
  const stored = readStoredSession();
  if (!stored?.token) return {};
  return {
    Authorization: `Bearer ${stored.token}`,
  };
}

async function handleFetchResponse<T>(
  response: Response,
  options?: RequestOptions
): Promise<T> {
  if (response.status === 401) {
    clearStoredSession();
    if (!options?.silent) {
      handlers.onErrorToast?.('Session expired, please log in again.');
    }
    handlers.onUnauthorized?.();
    throw new ApiError(401, 'Session expired, please log in again.');
  }

  let data: ApiResponseEnvelope<T>;
  try {
    data = (await response.json()) as ApiResponseEnvelope<T>;
  } catch {
    const message = response.ok ? 'Invalid server response.' : `Server error (${response.status}).`;
    if (!options?.silent) {
      handlers.onErrorToast?.(message);
    }
    throw new ApiError(-1, message);
  }

  if (typeof data?.msgId !== 'number') {
    const message = 'Unexpected server response format.';
    if (!options?.silent) {
      handlers.onErrorToast?.(message);
    }
    throw new ApiError(-1, message);
  }

  if (data.msgId === 1) {
    return data.msg;
  }

  if (data.msgId === -2) {
    const message = "You don't have permission for this action.";
    if (!options?.silent) {
      handlers.onErrorToast?.(message);
    }
    throw new ApiError(-2, message);
  }

  const message =
    typeof data.msg === 'string' && data.msg.trim()
      ? data.msg
      : data.msgId === 0
      ? 'No data / validation failed.'
      : 'An unexpected error occurred.';

  if (!options?.silent) {
    handlers.onErrorToast?.(message);
  }
  throw new ApiError(data.msgId, message);
}

/**
 * Perform GET request with SEC_KEY and query params.
 */
export async function apiGet<T = ApiTablesResponse>(
  path: string,
  params: Record<string, string | number | boolean | undefined | null> = {},
  options?: RequestOptions
): Promise<T> {
  if (!API_BASE) {
    const msg = 'VITE_API_BASE is not configured. Set VITE_API_BASE and VITE_SEC_KEY in Secrets / .env.';
    if (!options?.silent) handlers.onErrorToast?.(msg);
    throw new ApiError(-99, msg);
  }
  if (!SEC_KEY) {
    const msg = 'VITE_SEC_KEY is not configured. Set VITE_SEC_KEY in Secrets / .env.';
    if (!options?.silent) handlers.onErrorToast?.(msg);
    throw new ApiError(-99, msg);
  }

  const query = new URLSearchParams();
  query.set('SEC_KEY', SEC_KEY);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      query.set(key, String(value));
    }
  });

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE}${normalizedPath}?${query.toString()}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        ...getAuthHeaders(options?.skipAuth),
      },
    });
  } catch {
    const msg = 'Cannot reach the server. Check network or backend CORS configuration.';
    if (!options?.silent) handlers.onErrorToast?.(msg);
    throw new ApiError(-99, msg);
  }

  return handleFetchResponse<T>(response, options);
}

/**
 * Perform POST request with SEC_KEY in JSON body and Bearer Authorization header.
 */
export async function apiPost<T = ApiTablesResponse>(
  path: string,
  body: Record<string, unknown> = {},
  options?: RequestOptions
): Promise<T> {
  if (!API_BASE) {
    const msg = 'VITE_API_BASE is not configured. Set VITE_API_BASE and VITE_SEC_KEY in Secrets / .env.';
    if (!options?.silent) handlers.onErrorToast?.(msg);
    throw new ApiError(-99, msg);
  }
  if (!SEC_KEY) {
    const msg = 'VITE_SEC_KEY is not configured. Set VITE_SEC_KEY in Secrets / .env.';
    if (!options?.silent) handlers.onErrorToast?.(msg);
    throw new ApiError(-99, msg);
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE}${normalizedPath}`;

  const payload = {
    SEC_KEY,
    ...body,
  };

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(options?.skipAuth),
      },
      body: JSON.stringify(payload),
    });
  } catch {
    const msg = 'Cannot reach the server. Check network or backend CORS configuration.';
    if (!options?.silent) handlers.onErrorToast?.(msg);
    throw new ApiError(-99, msg);
  }

  return handleFetchResponse<T>(response, options);
}
