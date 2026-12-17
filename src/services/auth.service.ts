/**
 * Authentication & Session Service
 * Connects to live Omech HRM Auth API and persists session in sessionStorage.
 */

import {
  ApiFormPermission,
  ApiUserInfo,
  Role,
  StoredAuthSession,
  UserSession,
} from '../types';
import {
  apiPost,
  clearStoredSession,
  readStoredSession,
  writeStoredSession,
} from './api/client';

interface LoginApiResponse {
  Token: string;
  Token_Exp_Duration: number;
  T0: ApiUserInfo[];
  T1: ApiFormPermission[];
}

interface ReloginApiResponse {
  Token: string;
  Token_Exp_Duration: number;
}

export function mapRoleSrnoToRole(roleSrno: number): Role {
  switch (roleSrno) {
    case 1: // Admin
    case 2: // HR
      return 'admin';
    case 3: // Supervisor
      return 'supervisor';
    case 4: // Worker
    default:
      return 'worker';
  }
}

export function mapStoredToUserSession(stored: StoredAuthSession): UserSession {
  const user = stored.user;
  const durationMs = Math.max(0, stored.expiresAt - Date.now());
  return {
    userId: user.USER_SRNO,
    userName: user.USER_NAME,
    employeeId: user.EMPLOYEE_SRNO || 0,
    employeeCode: '',
    name: user.DISPLAY_NAME || user.USER_NAME,
    role: mapRoleSrnoToRole(user.ROLE_SRNO),
    roleSrno: user.ROLE_SRNO,
    roleName: user.ROLE_NAME || '',
    departmentId: 0,
    supervisorDepartments: [],
    issuedAt: Math.max(0, stored.expiresAt - durationMs),
    expiresAt: stored.expiresAt,
  };
}

export const authService = {
  /**
   * Restore current stored session from sessionStorage.
   */
  getStoredAuth(): StoredAuthSession | null {
    const stored = readStoredSession();
    if (!stored) return null;
    if (stored.expiresAt && Date.now() >= stored.expiresAt) {
      clearStoredSession();
      return null;
    }
    return stored;
  },

  /**
   * Login via POST /api/Auth/Get_user_login
   */
  async login(userName: string, password: string): Promise<StoredAuthSession> {
    const deviceInfo = (typeof navigator !== 'undefined' ? navigator.userAgent : 'Web').slice(0, 200);
    const msg = await apiPost<LoginApiResponse>(
      '/api/Auth/Get_user_login',
      {
        USER_NAME: userName.trim(),
        PASSWORD: password,
        DEVICE_INFO: deviceInfo,
      },
      { skipAuth: true }
    );

    const user = msg?.T0?.[0];
    if (!msg?.Token || !user) {
      throw new Error('Invalid login response from server.');
    }

    const durationMins = Number(msg.Token_Exp_Duration) || 480;
    const expiresAt = Date.now() + durationMins * 60 * 1000;

    const stored: StoredAuthSession = {
      token: msg.Token,
      expiresAt,
      user,
      forms: Array.isArray(msg.T1) ? msg.T1 : [],
    };

    writeStoredSession(stored);
    return stored;
  },

  /**
   * Keep-alive relogin via POST /api/Auth/Get_user_Relogin
   */
  async relogin(): Promise<StoredAuthSession> {
    const current = readStoredSession();
    if (!current) {
      throw new Error('No active session.');
    }

    const msg = await apiPost<ReloginApiResponse>(
      '/api/Auth/Get_user_Relogin',
      {},
      { silent: true }
    );

    if (!msg?.Token) {
      throw new Error('Invalid relogin response.');
    }

    const durationMins = Number(msg.Token_Exp_Duration) || 480;
    const updated: StoredAuthSession = {
      ...current,
      token: msg.Token,
      expiresAt: Date.now() + durationMins * 60 * 1000,
    };

    writeStoredSession(updated);
    return updated;
  },

  /**
   * Logout via POST /api/Auth/Get_user_Logout (ignore result) and clear storage.
   */
  async logout(): Promise<void> {
    const current = readStoredSession();
    try {
      if (current?.token) {
        await apiPost('/api/Auth/Get_user_Logout', {}, { silent: true });
      }
    } catch {
      // Ignore logout API errors
    } finally {
      clearStoredSession();
    }
  },
};
