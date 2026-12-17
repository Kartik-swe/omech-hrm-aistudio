/**
 * Backend API Configuration
 * Values are loaded exclusively from Vite environment variables.
 */

export const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/+$/, '');
export const SEC_KEY = import.meta.env.VITE_SEC_KEY || '';
