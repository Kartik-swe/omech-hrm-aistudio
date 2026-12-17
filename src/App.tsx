/**
 * Omech HRM Main Application Entry
 * Configuration-driven Human Resource Management for Indian Pipe Manufacturing
 */

import React, { useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import { AppLayout } from './components/layout/AppLayout';
import { DashboardView } from './components/dashboard/DashboardView';
import { AttendanceView } from './components/attendance/AttendanceView';
import { LeaveView } from './components/leave/LeaveView';
import { WorkersView } from './components/workers/WorkersView';
import { RosterView } from './components/roster/RosterView';
import { PayrollView } from './components/payroll/PayrollView';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { ReportsView } from './components/reports/ReportsView';
import { SettingsView } from './components/settings/SettingsView';
import { LoginView } from './components/auth/LoginView';
import { registerApiHandlers } from './services/api/client';
import { normalizeFormUrl } from './hooks/usePermission';

// Create a single TanStack QueryClient instance
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      refetchOnWindowFocus: false,
    },
  },
});

/**
 * Bridges global API client error/401 events to ToastContext, AuthContext, and React Router.
 */
function ApiClientBridge() {
  const { error } = useToast();
  const { clearLocalSession } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    registerApiHandlers({
      onErrorToast: (msg: string) => error(msg),
      onUnauthorized: () => {
        clearLocalSession();
        navigate('/login', { replace: true });
      },
    });
  }, [error, clearLocalSession, navigate]);

  return null;
}

function ProtectedRoutes() {
  const { session } = useAuth();

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  return <AppLayout />;
}

/**
 * Route guard backed by login response T1 (FORM_URL + CAN_VIEW === "Yes").
 */
function FormRouteGuard({
  formUrl,
  allowedUrls,
  children,
}: {
  formUrl: string;
  allowedUrls?: string[];
  children: React.ReactElement;
}) {
  const { forms } = useAuth();
  const { error } = useToast();
  const warnedRef = useRef(false);

  const normalizedTargets = (allowedUrls && allowedUrls.length > 0 ? allowedUrls : [formUrl]).map(
    (u) => normalizeFormUrl(u)
  );
  const isHome = normalizedTargets.includes('/');
  const hasAccess = forms.some(
    (f) =>
      normalizedTargets.includes(normalizeFormUrl(f.FORM_URL)) &&
      String(f.CAN_VIEW || '').trim().toLowerCase() === 'yes'
  );

  useEffect(() => {
    if (!hasAccess && !isHome && !warnedRef.current) {
      warnedRef.current = true;
      error("You don't have access to that page.");
    }
    if (hasAccess) {
      warnedRef.current = false;
    }
  }, [hasAccess, isHome, error]);

  if (!hasAccess && !isHome) {
    return <Navigate to="/" replace />;
  }

  return children;
}

function PublicAuthRoute() {
  const { session } = useAuth();

  if (session) {
    return <Navigate to="/" replace />;
  }

  return <LoginView />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <ApiClientBridge />
              <Routes>
                {/* Public Auth Route */}
                <Route path="/login" element={<PublicAuthRoute />} />

                {/* Protected Operational Routes inside AppLayout */}
                <Route element={<ProtectedRoutes />}>
                  <Route
                    index
                    element={
                      <FormRouteGuard formUrl="/">
                        <DashboardView />
                      </FormRouteGuard>
                    }
                  />
                  <Route
                    path="attendance"
                    element={
                      <FormRouteGuard formUrl="/attendance">
                        <AttendanceView />
                      </FormRouteGuard>
                    }
                  />
                  <Route
                    path="leave"
                    element={
                      <FormRouteGuard formUrl="/leave">
                        <LeaveView />
                      </FormRouteGuard>
                    }
                  />
                  <Route
                    path="workers"
                    element={
                      <FormRouteGuard formUrl="/workers">
                        <WorkersView />
                      </FormRouteGuard>
                    }
                  />
                  <Route
                    path="roster"
                    element={
                      <FormRouteGuard formUrl="/roster">
                        <RosterView />
                      </FormRouteGuard>
                    }
                  />
                  <Route
                    path="payroll"
                    element={
                      <FormRouteGuard formUrl="/payroll">
                        <PayrollView />
                      </FormRouteGuard>
                    }
                  />
                  <Route
                    path="analytics"
                    element={
                      <FormRouteGuard formUrl="/analytics">
                        <AnalyticsView />
                      </FormRouteGuard>
                    }
                  />
                  <Route
                    path="reports"
                    element={
                      <FormRouteGuard formUrl="/reports">
                        <ReportsView />
                      </FormRouteGuard>
                    }
                  />
                  <Route
                    path="settings"
                    element={
                      <FormRouteGuard
                        formUrl="/settings"
                        allowedUrls={['/settings', '/settings/holidays']}
                      >
                        <SettingsView />
                      </FormRouteGuard>
                    }
                  />
                </Route>

                {/* Catch-all fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
