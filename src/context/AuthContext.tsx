/**
 * Authentication Context & Session Provider
 * Restores session from sessionStorage (omech_session), manages JWT keep-alive relogin,
 * exposes role-aware helpers and form permissions (T1).
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  ReactNode,
} from 'react';
import { ApiFormPermission, Employee, Role, StoredAuthSession, UserSession } from '../types';
import { authService, mapStoredToUserSession } from '../services/auth.service';
import { employeeService } from '../services/employee.service';
import { clearStoredSession } from '../services/api/client';

interface AuthContextType {
  session: UserSession | null;
  forms: ApiFormPermission[];
  employee: Employee | null;
  role: Role | null;
  isLoading: boolean;
  login: (userName: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  clearLocalSession: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const MAX_TIMEOUT_MS = 2147483647;
const FIVE_MINUTES_MS = 5 * 60 * 1000;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [storedAuth, setStoredAuth] = useState<StoredAuthSession | null>(() =>
    authService.getStoredAuth()
  );
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const reloginTimerRef = useRef<number | null>(null);

  const session = useMemo<UserSession | null>(
    () => (storedAuth ? mapStoredToUserSession(storedAuth) : null),
    [storedAuth]
  );

  const forms = useMemo<ApiFormPermission[]>(
    () => storedAuth?.forms || [],
    [storedAuth]
  );

  // Safely resolve optional localStorage employee record when EMPLOYEE_SRNO > 0
  const loadLinkedEmployee = useCallback(async (employeeId: number) => {
    if (!employeeId || employeeId <= 0) {
      setEmployee(null);
      return;
    }
    try {
      const emp = await employeeService.getEmployeeById(employeeId);
      setEmployee(emp);
    } catch {
      setEmployee(null);
    }
  }, []);

  // Initial boot restore
  useEffect(() => {
    let active = true;
    async function init() {
      const restored = authService.getStoredAuth();
      if (active) {
        setStoredAuth(restored);
      }
      if (restored?.user?.EMPLOYEE_SRNO) {
        await loadLinkedEmployee(restored.user.EMPLOYEE_SRNO);
      } else if (active) {
        setEmployee(null);
      }
      if (active) {
        setIsLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [loadLinkedEmployee]);

  const clearLocalSession = useCallback(() => {
    if (reloginTimerRef.current !== null) {
      window.clearTimeout(reloginTimerRef.current);
      reloginTimerRef.current = null;
    }
    clearStoredSession();
    setStoredAuth(null);
    setEmployee(null);
  }, []);

  const logout = useCallback(async () => {
    if (reloginTimerRef.current !== null) {
      window.clearTimeout(reloginTimerRef.current);
      reloginTimerRef.current = null;
    }
    await authService.logout();
    setStoredAuth(null);
    setEmployee(null);
  }, []);

  // Keep-alive timer: 5 minutes before expiresAt, call Get_user_Relogin
  useEffect(() => {
    if (reloginTimerRef.current !== null) {
      window.clearTimeout(reloginTimerRef.current);
      reloginTimerRef.current = null;
    }

    if (!storedAuth) return;

    const msUntilRefresh = Math.max(0, storedAuth.expiresAt - Date.now() - FIVE_MINUTES_MS);
    const delay = Math.min(msUntilRefresh, MAX_TIMEOUT_MS);

    reloginTimerRef.current = window.setTimeout(async () => {
      try {
        const refreshed = await authService.relogin();
        setStoredAuth(refreshed);
      } catch {
        await logout();
      }
    }, delay);

    return () => {
      if (reloginTimerRef.current !== null) {
        window.clearTimeout(reloginTimerRef.current);
        reloginTimerRef.current = null;
      }
    };
  }, [storedAuth, logout]);

  const login = useCallback(
    async (userName: string, password: string) => {
      setIsLoading(true);
      try {
        const nextAuth = await authService.login(userName, password);
        setStoredAuth(nextAuth);
        await loadLinkedEmployee(nextAuth.user.EMPLOYEE_SRNO);
      } finally {
        setIsLoading(false);
      }
    },
    [loadLinkedEmployee]
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        forms,
        employee,
        role: session?.role || null,
        isLoading,
        login,
        logout,
        clearLocalSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
