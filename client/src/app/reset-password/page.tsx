'use client';

/**
 * Client Component: /reset-password
 * Validates the one-time token from the reset email and lets the user choose a new password.
 */

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { VaultLogo } from '../../components/VaultLogo';

const resetFormSchema = z
  .object({
    newPassword: z
      .string({ required_error: 'Password is required' })
      .min(6, 'Password must be at least 6 characters')
      .max(100, 'Password must not exceed 100 characters'),
    confirmPassword: z
      .string({ required_error: 'Please confirm your password' })
      .min(1, 'Please confirm your password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ResetFormValues = z.infer<typeof resetFormSchema>;

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token')?.trim() || '';

  const [checkingToken, setCheckingToken] = useState(Boolean(token));
  const [tokenValid, setTokenValid] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetFormSchema),
  });

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    fetch(`/api/auth/reset-password/verify?token=${encodeURIComponent(token)}`, {
      credentials: 'include',
    })
      .then((res) => res.json())
      .then((body: { valid?: boolean }) => {
        if (!cancelled) {
          setTokenValid(Boolean(body?.valid));
          setCheckingToken(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTokenValid(false);
          setCheckingToken(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const onSubmit = async (data: ResetFormValues) => {
    if (!token) return;
    setSubmitting(true);
    setServerError(null);

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          token,
          newPassword: data.newPassword,
        }),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerError(
          typeof body?.message === 'string'
            ? body.message
            : 'Unable to reset password. Request a fresh link.'
        );
        setSubmitting(false);
        return;
      }

      setCompleted(true);
      setSubmitting(false);
    } catch {
      setServerError('Network error occurred. Please check your connection.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-radial from-zinc-900 to-zinc-950">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <VaultLogo className="h-12 w-12 mx-auto mb-3 shadow-lg shadow-emerald-500/10" />
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Create New Password
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Set a fresh password for your Vault account
          </p>
        </div>

        <div className="bg-zinc-900/80 border border-zinc-800/80 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl">
          {checkingToken ? (
            <div className="py-8 text-center text-sm text-zinc-400">
              Validating your reset link...
            </div>
          ) : completed ? (
            <div className="text-center space-y-4">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 mx-auto">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-white">Password Updated!</h2>
                <p className="text-sm text-zinc-300">
                  Your password has been securely reset. You can now sign in to Vault.
                </p>
              </div>
              <div className="pt-2">
                <Link
                  href="/login"
                  className="inline-block w-full py-2.5 px-4 rounded-xl font-medium text-sm text-zinc-950 bg-emerald-400 hover:bg-emerald-300 transition-colors"
                >
                  Sign In to Vault &rarr;
                </Link>
              </div>
            </div>
          ) : !token || !tokenValid ? (
            <div className="text-center space-y-4 py-2">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-400 mx-auto">
                <AlertTriangle className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-white">Link Expired or Invalid</h2>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  This password reset link is invalid, has expired (15-minute limit), or was
                  already used.
                </p>
              </div>
              <div className="pt-2 flex flex-col gap-2">
                <Link
                  href="/forgot-password"
                  className="w-full py-2.5 px-4 rounded-xl font-medium text-sm text-zinc-950 bg-emerald-400 hover:bg-emerald-300 transition-colors"
                >
                  Request a New Reset Link
                </Link>
                <Link
                  href="/login"
                  className="text-xs text-zinc-400 hover:text-white transition-colors py-1"
                >
                  Back to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <>
              {serverError && (
                <div className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs sm:text-sm">
                  {serverError}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <label
                    htmlFor="new-password"
                    className="block text-xs font-medium text-zinc-300 uppercase tracking-wider mb-1.5"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="new-password"
                      type={showNew ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="At least 6 characters"
                      disabled={submitting}
                      {...register('newPassword')}
                      className={`w-full pl-4 pr-11 py-2.5 rounded-xl bg-zinc-950/60 border text-white placeholder-zinc-500 text-sm transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                        errors.newPassword
                          ? 'border-rose-500/60 focus:border-rose-500'
                          : 'border-zinc-800 focus:border-emerald-500/60'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew(!showNew)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1 cursor-pointer"
                      aria-label={showNew ? 'Hide password' : 'Show password'}
                      tabIndex={-1}
                    >
                      {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.newPassword && (
                    <p className="mt-1.5 text-xs text-rose-400 font-medium">
                      {errors.newPassword.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="confirm-password"
                    className="block text-xs font-medium text-zinc-300 uppercase tracking-wider mb-1.5"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      id="confirm-password"
                      type={showConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter password"
                      disabled={submitting}
                      {...register('confirmPassword')}
                      className={`w-full pl-4 pr-11 py-2.5 rounded-xl bg-zinc-950/60 border text-white placeholder-zinc-500 text-sm transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                        errors.confirmPassword
                          ? 'border-rose-500/60 focus:border-rose-500'
                          : 'border-zinc-800 focus:border-emerald-500/60'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm(!showConfirm)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1 cursor-pointer"
                      aria-label={showConfirm ? 'Hide password' : 'Show password'}
                      tabIndex={-1}
                    >
                      {showConfirm ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="mt-1.5 text-xs text-rose-400 font-medium">
                      {errors.confirmPassword.message}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-2 py-3 px-4 rounded-xl font-medium text-sm text-zinc-950 bg-emerald-400 hover:bg-emerald-300 active:scale-[0.99] transition-all duration-150 shadow-lg shadow-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {submitting ? 'Saving Password...' : 'Save New Password'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
          <div className="text-zinc-400 text-xs">Loading reset form...</div>
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
