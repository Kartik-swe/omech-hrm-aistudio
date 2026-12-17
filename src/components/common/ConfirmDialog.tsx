/**
 * Reusable In-App Confirmation Dialog
 * Replaces native browser confirm dialogs inside the iframe.
 */

import React from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isPending?: boolean;
  variant?: 'danger' | 'warning';
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  isPending = false,
  variant = 'danger',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-[60]">
      <div className="bg-stone-900 border border-stone-700 w-full max-w-md shadow-2xl overflow-hidden">
        <div className="bg-stone-950 px-5 py-3.5 border-b border-stone-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle
              className={`w-4 h-4 ${variant === 'danger' ? 'text-red-400' : 'text-amber-400'}`}
            />
            <h3 className="font-display font-bold text-base text-stone-100">{title}</h3>
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={onCancel}
            className="p-1 text-stone-400 hover:text-stone-200 border border-stone-800 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 text-xs text-stone-300 leading-relaxed">{message}</div>

        <div className="bg-stone-950 px-5 py-3 border-t border-stone-800 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isPending}
            onClick={onCancel}
            className="px-3 py-1.5 text-stone-400 hover:text-stone-200 text-xs disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={onConfirm}
            className={`px-4 py-1.5 font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5 disabled:opacity-60 ${
              variant === 'danger'
                ? 'bg-red-500 hover:bg-red-400 text-white'
                : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
            }`}
          >
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
