/**
 * Topbar Component
 * Industrial navigation bar with live clock, user role display, theme toggle, and logout
 */

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LiveClock } from './LiveClock';
import { STRINGS } from '../../constants/strings';
import { useCheckIn, useCheckOut, useDailyAttendance } from '../../hooks/useHRM';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import { LogIn, LogOut, Shield, Sun, Moon } from 'lucide-react';

export function Topbar({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const { session, employee, role, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { success, warning, error } = useToast();
  const navigate = useNavigate();

  const todayStr = '2026-09-05';
  const { data: todayRecords } = useDailyAttendance(todayStr);
  const checkInMutation = useCheckIn();
  const checkOutMutation = useCheckOut();

  const currentRecord = employee ? todayRecords?.find((r) => r.employeeId === employee.id) : undefined;
  const isPunchedIn = Boolean(currentRecord?.checkIn && !currentRecord?.checkOut);

  const handleLivePunch = async () => {
    if (!employee) return;
    try {
      if (!currentRecord?.checkIn) {
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        await checkInMutation.mutateAsync({ employeeId: employee.id, time: timeStr, date: todayStr });
        success(`Punch-in recorded at ${timeStr} for ${employee.name}`);
      } else if (!currentRecord.checkOut) {
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        await checkOutMutation.mutateAsync({ employeeId: employee.id, time: timeStr, date: todayStr });
        success(`Punch-out recorded at ${timeStr}. Work shift completed.`);
      } else {
        warning(`Both punch-in (${currentRecord.checkIn}) and punch-out (${currentRecord.checkOut}) already recorded for today.`);
      }
    } catch (err: any) {
      error(err.message || 'Failed to record punch');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const displayName = session?.name || employee?.name || 'User';
  const displayRole = session?.roleName || role || 'User';

  return (
    <header className="h-14 bg-stone-900 border-b border-stone-800 flex items-center justify-between px-4 sticky top-0 z-30 select-none">
      {/* Left: Mobile Toggle & Plant Info */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="md:hidden p-1.5 text-stone-400 hover:text-stone-200 border border-stone-800"
          aria-label="Toggle Navigation"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="square" strokeLinejoin="miter" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 bg-amber-500 ring-2 ring-amber-500/20" />
          <div>
            <div className="font-display font-bold tracking-wider text-sm text-stone-100 flex items-center gap-2">
              <span>{STRINGS.APP_NAME}</span>
            </div>
            <div className="text-[10px] text-stone-400 font-mono hidden sm:block">
              {STRINGS.FACTORY_LOCATION}
            </div>
          </div>
        </div>
      </div>

      {/* Middle: Live Shop-Floor Clock */}
      <div className="hidden lg:block">
        <LiveClock />
      </div>

      {/* Right: Quick Punch, Theme Toggle, User Info & Logout */}
      <div className="flex items-center gap-2.5">
        {/* Quick Punch Button (only when logged-in user has a linked worker in local store) */}
        {employee && (
          <button
            onClick={handleLivePunch}
            disabled={checkInMutation.isPending || checkOutMutation.isPending}
            className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors flex items-center gap-1.5 border ${
              isPunchedIn
                ? 'bg-amber-500 text-stone-950 hover:bg-amber-400 border-amber-400'
                : 'bg-stone-800 text-stone-200 hover:bg-stone-700 border-stone-700'
            }`}
            title="Register live attendance punch"
          >
            {isPunchedIn ? (
              <>
                <LogOut className="w-3.5 h-3.5" />
                <span>Punch Out ({currentRecord?.checkIn})</span>
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5 text-amber-400" />
                <span>{currentRecord?.checkOut ? 'Shift Done' : 'Punch In'}</span>
              </>
            )}
          </button>
        )}

        {/* Light / Dark Mode Toggle */}
        <button
          onClick={toggleTheme}
          className="flex items-center gap-1.5 px-2.5 py-1.5 bg-stone-950 hover:bg-stone-800 border border-stone-800 text-xs text-stone-300 transition-colors"
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle Theme"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-mono text-[11px] hidden sm:inline">Light</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-blue-500" />
              <span className="font-mono text-[11px] hidden sm:inline">Dark</span>
            </>
          )}
        </button>

        {/* Active User & Real Role Badge */}
        <div className="flex items-center gap-2 px-2.5 py-1.5 bg-stone-950 border border-stone-800 text-xs text-stone-300">
          <Shield className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span className="font-medium text-stone-200 hidden sm:inline truncate max-w-[140px]">
            {displayName}
          </span>
          <span className="px-1.5 py-0.5 text-[10px] font-mono bg-amber-500/10 text-amber-400 border border-amber-500/30">
            {displayRole}
          </span>
        </div>

        {/* Sign Out Button */}
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 px-2.5 py-1.5 bg-stone-950 hover:bg-red-500/15 border border-stone-800 hover:border-red-500/40 text-xs text-stone-300 hover:text-red-300 transition-colors"
          title="Sign Out"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline font-mono text-[11px]">Sign out</span>
        </button>
      </div>
    </header>
  );
}
