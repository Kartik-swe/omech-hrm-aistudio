/**
 * Authentication & Login View
 * Industrial Factory terminal design connected to live Omech HRM Auth API.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import { STRINGS } from '../../constants/strings';
import { ApiError } from '../../services/api/client';
import {
  Factory,
  LogIn,
  Sun,
  Moon,
  Loader2,
  AlertCircle,
} from 'lucide-react';

export function LoginView() {
  const { login, session } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { error, success } = useToast();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (session) {
      navigate('/', { replace: true });
    }
  }, [session, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!username.trim() || !password) {
      setFormError('Please enter both user name and password.');
      return;
    }

    setIsLoading(true);
    try {
      await login(username.trim(), password);
      success(`Signed in as ${username.trim()}`);
      navigate('/', { replace: true });
    } catch (err: any) {
      const msg = err?.message || 'Sign in failed';
      setFormError(msg);
      if (!(err instanceof ApiError)) {
        error(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-950 flex flex-col items-center justify-center p-4 relative">
      {/* Light / Dark Mode Toggle on Login Screen */}
      <div className="absolute top-4 right-4">
        <button
          onClick={toggleTheme}
          type="button"
          className="flex items-center gap-2 px-3 py-1.5 bg-stone-900 hover:bg-stone-800 border border-stone-800 text-xs text-stone-300 transition-colors shadow-md"
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle Theme"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-mono text-xs">Light Mode</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-blue-500" />
              <span className="font-mono text-xs">Dark Mode</span>
            </>
          )}
        </button>
      </div>

      {/* Industrial Brand Frame */}
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 bg-amber-500 text-stone-950 font-bold mb-2 shadow-lg">
            <Factory className="w-7 h-7" />
          </div>
          <h1 className="font-display font-bold text-2xl text-stone-100 uppercase tracking-tight">
            {STRINGS.APP_NAME}
          </h1>
          <p className="text-xs text-stone-400 font-mono">
            {STRINGS.COMPANY_NAME} • Factory Terminal
          </p>
        </div>

        {/* Credentials Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-stone-900 border border-stone-800 p-5 space-y-4 text-xs shadow-2xl"
        >
          <div className="text-[11px] font-mono text-stone-400 uppercase tracking-wider font-semibold border-b border-stone-800 pb-2">
            Terminal Operator Sign-In
          </div>

          {formError && (
            <div className="p-2.5 bg-red-500/10 border border-red-500/40 text-red-300 flex items-start gap-2 text-xs">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="login-username"
              className="block text-[11px] font-mono text-stone-400 uppercase mb-1"
            >
              User name
            </label>
            <input
              id="login-username"
              type="text"
              required
              autoComplete="username"
              placeholder="Enter user name"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={isLoading}
              className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 font-mono focus:border-amber-500 outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-[11px] font-mono text-stone-400 uppercase mb-1"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading}
              className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 font-mono focus:border-amber-500 outline-none disabled:opacity-60"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-stone-950 font-semibold uppercase tracking-wider text-xs flex items-center justify-center gap-2 transition"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>Sign in</span>
              </>
            )}
          </button>
        </form>

        {/* Legal & Compliance Footer */}
        <div className="text-center text-[10px] font-mono text-stone-500">
          <div>{STRINGS.FACTORY_LOCATION} • Maharashtra Factory Inspectorate</div>
          <div>All access is logged for statutory audit compliance.</div>
        </div>
      </div>
    </div>
  );
}
