/**
 * Form Permission Hooks (derived from login response T1)
 */

import { useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { PermissionFlags } from '../types';

function isYes(val?: string | null): boolean {
  return String(val || '').trim().toLowerCase() === 'yes';
}

export function normalizeFormUrl(url?: string | null): string {
  if (!url) return '/';
  const trimmed = url.trim().toLowerCase();
  if (!trimmed || trimmed === '/') return '/';
  return trimmed.startsWith('/') ? trimmed.replace(/\/+$/, '') : `/${trimmed.replace(/\/+$/, '')}`;
}

/**
 * Returns { canView, canAdd, canEdit, canDelete } for a given form ID (FID).
 */
export function usePermission(fid: number): PermissionFlags {
  const { forms } = useAuth();

  return useMemo(() => {
    const form = forms.find((f) => Number(f.FORM_SRNO) === fid);
    if (!form) {
      return {
        canView: false,
        canAdd: false,
        canEdit: false,
        canDelete: false,
      };
    }

    return {
      canView: isYes(form.CAN_VIEW),
      canAdd: isYes(form.CAN_ADD),
      canEdit: isYes(form.CAN_EDIT),
      canDelete: isYes(form.CAN_DELETE),
    };
  }, [forms, fid]);
}

/**
 * Checks whether the logged-in user has access to a given route URL in T1.
 */
export function useHasRouteAccess(pathname: string): boolean {
  const { forms } = useAuth();
  const target = normalizeFormUrl(pathname);

  return useMemo(() => {
    return forms.some(
      (f) => normalizeFormUrl(f.FORM_URL) === target && isYes(f.CAN_VIEW)
    );
  }, [forms, target]);
}
