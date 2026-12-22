'use client';

/**
 * Client Component: /forgot-password
 * Sends a one-time Brevo HTTPS reset link to the user's registered email address.
 */

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { forgotPasswordSchema, ForgotPasswordInput } from '@vault/shared';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { VaultLogo } from '../../components/VaultLogo';

export default function ForgotPasswordPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (data: ForgotPasswordInput) => {
    setIsLoading(true);
    setServerError(null);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerError(
          typeof body?.message === 'string'
            ? body.message
            : 'Unable to send reset email right now.'
        );
        setIsLoading(false);
        return;
      }

      setSubmittedEmail(data.email);
      setIsLoading(false);
    } catch {
      setServerError('Network error occurred. Please check your connection and try again.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-radial from-zinc-900 to-zinc-950">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <VaultLogo className="h-12 w-12 mx-auto mb-3 shadow-lg shadow-emerald-500/10" />
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Reset Vault Password
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Enter your account email and we&apos;ll send a secure reset link
          </p>
        </div>

        <div className="bg-zinc-900/80 border border-zinc-800/80 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl">
          {submittedEmail ? (
            <div className="text-center space-y-4">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 mx-auto">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-white">Check your email</h2>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  If an account matches <strong className="text-white">{submittedEmail}</strong>,
                  we sent a one-time password reset link valid for{' '}
                  <strong className="text-emerald-400">15 minutes</strong>.
                </p>
                <p className="text-xs text-zinc-400 pt-1">
                  Don&apos;t see it? Check your Spam or Updates folder.
                </p>
              </div>
              <div className="pt-3 flex flex-col gap-2">
                <Link
                  href="/login"
                  className="w-full py-2.5 px-4 rounded-xl font-medium text-sm text-zinc-950 bg-emerald-400 hover:bg-emerald-300 transition-colors text-center"
                >
                  Back to Sign In
                </Link>
                <button
                  type="button"
                  onClick={() => setSubmittedEmail(null)}
                  className="w-full py-2 text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  Try a different email address
                </button>
              </div>
            </div>
          ) : (
            <>
              {serverError && (
                <div className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs sm:text-sm">
                  {serverError}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                <div>
                  <label
                    htmlFor="forgot-email"
                    className="block text-xs font-medium text-zinc-300 uppercase tracking-wider mb-1.5"
                  >
                    Registered Email Address
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@example.com"
                      disabled={isLoading}
                      {...register('email')}
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-950/60 border text-white placeholder-zinc-500 text-sm transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                        errors.email
                          ? 'border-rose-500/60 focus:border-rose-500'
                          : 'border-zinc-800 focus:border-emerald-500/60'
                      }`}
                    />
                  </div>
                  {errors.email && (
                    <p className="mt-1.5 text-xs text-rose-400 font-medium">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 px-4 rounded-xl font-medium text-sm text-zinc-950 bg-emerald-400 hover:bg-emerald-300 active:scale-[0.99] transition-all duration-150 shadow-lg shadow-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isLoading ? 'Sending Reset Link...' : 'Send Reset Link'}
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-zinc-800/60 text-center">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Return to Sign In</span>
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
