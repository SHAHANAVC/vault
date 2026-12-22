'use client';

/**
 * Client Component: ChangePasswordModal
 *
 * Allows an authenticated member to update their password in-app safely
 * using a top-layer native `<dialog closedby="any">` with pointer-bounds light-dismiss fallback.
 */

import React, { useEffect, useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Eye, EyeOff, KeyRound, X } from 'lucide-react';

const changeFormSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Current password is required' })
      .min(1, 'Current password is required'),
    newPassword: z
      .string({ required_error: 'New password is required' })
      .min(6, 'Password must be at least 6 characters')
      .max(100, 'Password must not exceed 100 characters'),
    confirmPassword: z
      .string({ required_error: 'Please confirm your new password' })
      .min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ChangeFormValues = z.infer<typeof changeFormSchema>;

export interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ChangePasswordModal({ isOpen, onClose }: ChangePasswordModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangeFormValues>({
    resolver: zodResolver(changeFormSchema),
  });

  // Sync React isOpen prop with native showModal() / close()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Listen for native `close` events (Esc / backdrop / close button)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      setServerError(null);
      setSucceeded(false);
      reset();
      onClose();
    };

    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose, reset]);

  // Fallback light-dismiss for browsers without native `<dialog closedby="any">`
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const handlePointerDown = (e: PointerEvent) => {
      if (dialog.open) pressedOutside = isOutside(e);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (dialog.open && pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  const onSubmit = async (data: ChangeFormValues) => {
    setSubmitting(true);
    setServerError(null);

    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          currentPassword: data.currentPassword,
          newPassword: data.newPassword,
        }),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerError(
          typeof body?.message === 'string'
            ? body.message
            : 'Unable to update password right now.'
        );
        setSubmitting(false);
        return;
      }

      setSucceeded(true);
      setSubmitting(false);
      reset();
    } catch {
      setServerError('Network error occurred. Please check your connection.');
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      className="m-auto w-[min(420px,calc(100dvw-1.5rem))] rounded-2xl border border-border bg-card text-foreground shadow-2xl p-0 overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <KeyRound className="w-4.5 h-4.5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 id={titleId} className="text-sm font-extrabold text-foreground truncate">
              Change Password
            </h1>
            <p className="text-[11px] text-muted truncate">
              Update your Vault login password
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close Change Password dialog"
          className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-muted hover:text-foreground hover:bg-background transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="p-5">
        {succeeded ? (
          <div className="text-center space-y-4 py-2">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 mx-auto">
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-foreground">Password Updated</h2>
              <p className="text-xs text-muted">
                Your new password is active for your next Vault login.
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs">
                {serverError}
              </div>
            )}

            <div>
              <label
                htmlFor="cp-current"
                className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1"
              >
                Current Password
              </label>
              <div className="relative">
                <input
                  id="cp-current"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  disabled={submitting}
                  {...register('currentPassword')}
                  className="w-full pl-3.5 pr-10 py-2 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground p-1 cursor-pointer"
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                  tabIndex={-1}
                >
                  {showCurrent ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              {errors.currentPassword && (
                <p className="mt-1 text-[11px] text-rose-500">{errors.currentPassword.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="cp-new"
                className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1"
              >
                New Password
              </label>
              <div className="relative">
                <input
                  id="cp-new"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="At least 6 characters"
                  disabled={submitting}
                  {...register('newPassword')}
                  className="w-full pl-3.5 pr-10 py-2 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground p-1 cursor-pointer"
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  tabIndex={-1}
                >
                  {showNew ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              {errors.newPassword && (
                <p className="mt-1 text-[11px] text-rose-500">{errors.newPassword.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="cp-confirm"
                className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1"
              >
                Confirm New Password
              </label>
              <input
                id="cp-confirm"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                disabled={submitting}
                {...register('confirmPassword')}
                className="w-full px-3.5 py-2 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-[11px] text-rose-500">{errors.confirmPassword.message}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="px-3.5 py-2 rounded-xl border border-border text-xs font-semibold text-muted hover:text-foreground cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
