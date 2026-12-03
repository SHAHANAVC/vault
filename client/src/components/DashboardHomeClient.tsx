'use client';

/**
 * Client Component: Home Page (/)
 *
 * Responsive Family Finance Command Center:
 * - Laptop (lg+): Top Overview Strip + 4 KPI Cards + Asymmetric 12-Col Bento Workspace
 *   (Left 5 cols: Accounts & Balances + Spending by Category; Right 7 cols: Live Transactions Ledger)
 * - Mobile (< lg): Clean stacked flow, overflow-safe cards/chips down to 320px, and
 *   5-slot bottom quick-action dock via AppNavbar.
 */

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  formatINR,
  PublicTransaction,
} from '@vault/shared';
import {
  useBuckets,
  useAuthMe,
} from '../lib/bucketHooks';
import {
  useMonthSummary,
  useCategoryBreakdown,
  useTransactions,
  useVoidTransaction,
} from '../lib/transactionHooks';
import { AppNavbar } from './AppNavbar';
import { TransactionModal } from './TransactionModal';
import { DashboardAlertsBanner } from './DashboardAlertsBanner';
import { WelcomeGuideView } from './WelcomeGuideView';
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRightLeft,
  Plus,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Users,
  Copy,
  Check,
  Send,
  PiggyBank,
  Search,
  RefreshCw,
  X,
  UserCheck,
  Pencil,
  BarChart3,
  Receipt,
} from 'lucide-react';

interface ActiveInvite {
  token: string;
  inviteUrl: string;
  expiresAt: string;
}

function getCurrentMonthString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function formatMonthTitle(yearMonth: string): string {
  const [yearStr, monthStr] = yearMonth.split('-');
  const year = parseInt(yearStr || '2026', 10);
  const month = parseInt(monthStr || '1', 10) - 1;
  const d = new Date(year, month, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function addMonths(yearMonth: string, delta: number): string {
  const [yearStr, monthStr] = yearMonth.split('-');
  let year = parseInt(yearStr || '2026', 10);
  let month = parseInt(monthStr || '1', 10) + delta;
  if (month < 1) {
    month = 12;
    year -= 1;
  } else if (month > 12) {
    month = 1;
    year += 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

function getMonthRangeIso(yearMonth: string): { fromDate: string; toDate: string } {
  const [yearStr, monthStr] = yearMonth.split('-');
  const year = parseInt(yearStr || '2026', 10);
  const month = parseInt(monthStr || '1', 10);
  const pad = (n: number) => String(n).padStart(2, '0');

  const fromDate = `${year}-${pad(month)}-01T00:00:00.000Z`;
  let nextYear = year;
  let nextMonth = month + 1;
  if (nextMonth > 12) {
    nextMonth = 1;
    nextYear += 1;
  }
  const toDate = `${nextYear}-${pad(nextMonth)}-01T00:00:00.000Z`;
  return { fromDate, toDate };
}

function getBucketIcon(type: string) {
  switch (type) {
    case 'cash':
      return '💵';
    case 'bank':
      return '🏛️';
    case 'fixed_savings':
      return '🛡️';
    case 'kuri':
      return '🪙';
    case 'gold_scheme':
      return '✨';
    case 'loan_given':
      return '🤝';
    case 'loan_taken':
      return '⏳';
    default:
      return '💼';
  }
}

function getBucketTypeBadge(type: string) {
  switch (type) {
    case 'cash':
      return { label: 'Cash in Hand', bg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' };
    case 'bank':
      return { label: 'Bank Account', bg: 'bg-blue-500/10 text-blue-700 dark:text-blue-400' };
    case 'fixed_savings':
      return { label: 'Fixed Savings', bg: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-400' };
    case 'kuri':
      return { label: 'Kuri / Chit', bg: 'bg-amber-500/10 text-amber-700 dark:text-amber-400' };
    case 'gold_scheme':
      return { label: 'Gold Scheme', bg: 'bg-yellow-500/10 text-yellow-700 dark:text-yellow-400' };
    case 'loan_given':
      return { label: 'Loan Lent', bg: 'bg-teal-500/10 text-teal-700 dark:text-teal-400' };
    case 'loan_taken':
      return { label: 'Loan Borrowed', bg: 'bg-rose-500/10 text-rose-700 dark:text-rose-400' };
    default:
      return { label: type, bg: 'bg-muted/10 text-muted' };
  }
}

export function DashboardHomeClient() {
  // Current session & auth
  const { data: authData, isLoading: authLoading, isError: authError } = useAuthMe();
  const user = authData?.user;
  const partner = authData?.partner;

  // Selected Month state
  const currentMonth = useMemo(() => getCurrentMonthString(), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);

  // Optional specific day filter (e.g. "2026-11-06" or empty for full month)
  const [selectedDay, setSelectedDay] = useState<string>('');

  const todayIsoDate = useMemo(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }, []);

  // Month or Day date range for transactions query (with local timezone boundaries)
  const { fromDate, toDate } = useMemo(() => {
    if (selectedDay) {
      const parts = selectedDay.split('-').map(Number);
      const y = parts[0];
      const m = parts[1];
      const d = parts[2];
      if (y && m && d) {
        const start = new Date(y, m - 1, d, 0, 0, 0, 0);
        const end = new Date(y, m - 1, d, 23, 59, 59, 999);
        return { fromDate: start.toISOString(), toDate: end.toISOString() };
      }
    }
    return getMonthRangeIso(selectedMonth);
  }, [selectedMonth, selectedDay]);

  // Live queries for the selected month
  const { data: monthSummary } = useMonthSummary(selectedMonth);
  const { data: categoryData, isLoading: categoriesLoading } = useCategoryBreakdown(selectedMonth);
  const { data: bucketData } = useBuckets();
  const buckets = bucketData?.buckets || [];

  // Transaction Filter state
  const [filterOwner, setFilterOwner] = useState<'me' | 'partner' | 'all'>('me');
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense' | 'transfer'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Transactions query
  const {
    data: txData,
    isLoading: txLoading,
  } = useTransactions({
    fromDate,
    toDate,
    type: filterType === 'all' ? undefined : filterType,
    category: filterCategory === 'all' ? undefined : filterCategory,
    createdBy: filterOwner === 'all' ? undefined : filterOwner,
    search: searchQuery.trim() || undefined,
    page: 1,
    limit: 50,
  });

  const transactions = txData?.transactions || [];

  // Dynamic Metrics for the filtered view
  const filteredMetrics = useMemo(() => {
    let incomeSum = 0;
    let expenseSum = 0;
    let transferSum = 0;
    let count = 0;

    for (const t of transactions) {
      if (t.status === 'voided') continue;
      count++;
      if (t.type === 'income') incomeSum += t.amount;
      else if (t.type === 'expense') expenseSum += t.amount;
      else if (t.type === 'transfer') transferSum += t.amount;
    }

    return {
      incomeSum,
      expenseSum,
      transferSum,
      netSum: incomeSum - expenseSum,
      count,
    };
  }, [transactions]);

  // Transaction Modal State
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalMode, setTxModalMode] = useState<'income' | 'expense' | 'transfer'>('income');
  const [preselectedBucketId, setPreselectedBucketId] = useState<string | undefined>(undefined);
  const [editingTx, setEditingTx] = useState<PublicTransaction | null>(null);

  // Partner Invite Modal State
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [activeInvite, setActiveInvite] = useState<ActiveInvite | null>(null);
  const [generatingInvite, setGeneratingInvite] = useState(false);
  const [copied, setCopied] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  // Void transaction mutation
  const voidMutation = useVoidTransaction();
  const [voidingId, setVoidingId] = useState<string | null>(null);

  // Open modal helpers
  const handleOpenIncome = (bucketId?: string) => {
    setEditingTx(null);
    setTxModalMode('income');
    setPreselectedBucketId(bucketId);
    setTxModalOpen(true);
  };

  const handleOpenExpense = (bucketId?: string) => {
    setEditingTx(null);
    setTxModalMode('expense');
    setPreselectedBucketId(bucketId);
    setTxModalOpen(true);
  };

  const handleOpenTransfer = (bucketId?: string) => {
    setEditingTx(null);
    setTxModalMode('transfer');
    setPreselectedBucketId(bucketId);
    setTxModalOpen(true);
  };

  const handleCreateInvite = async () => {
    setGeneratingInvite(true);
    setInviteError(null);
    try {
      const res = await fetch('/api/invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expiresInDays: 7 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setInviteError(data.message || 'Failed to generate invite');
        setGeneratingInvite(false);
        return;
      }
      setActiveInvite(data);
    } catch (_err) {
      setInviteError('Network error generating invite');
    } finally {
      setGeneratingInvite(false);
    }
  };

  const getEffectiveInviteUrl = (invite: ActiveInvite | null): string => {
    if (!invite) return '';
    if (typeof window !== 'undefined') {
      try {
        const parsed = new URL(invite.inviteUrl);
        if (
          parsed.hostname === 'localhost' ||
          parsed.hostname === '127.0.0.1' ||
          !invite.inviteUrl.startsWith('http')
        ) {
          return `${window.location.origin}/invite/${invite.token}`;
        }
      } catch {
        return `${window.location.origin}/invite/${invite.token}`;
      }
    }
    return invite.inviteUrl;
  };

  const handleCopyInvite = async () => {
    if (!activeInvite) return;
    try {
      const urlToCopy = getEffectiveInviteUrl(activeInvite);
      await navigator.clipboard.writeText(urlToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (_err) {}
  };

  const handleVoid = async (txId: string) => {
    if (
      !confirm(
        'Are you sure you want to void this transaction? An append-only reversal entry will be recorded.'
      )
    ) {
      return;
    }
    setVoidingId(txId);
    try {
      await voidMutation.mutateAsync(txId);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to void transaction';
      alert(message);
    } finally {
      setVoidingId(null);
    }
  };

  // Partition buckets into user buckets & partner/shared buckets
  const myBuckets = useMemo(
    () => buckets.filter((b) => !b.isArchived && b.ownerId === user?.id),
    [buckets, user?.id]
  );

  const partnerBuckets = useMemo(
    () => buckets.filter((b) => !b.isArchived && b.ownerId !== user?.id),
    [buckets, user?.id]
  );

  // Liquid funds = Cash & Bank accounts (Spendable immediately in hand or account)
  const myLiquidTotal = useMemo(() => {
    return myBuckets
      .filter((b) => b.type === 'cash' || b.type === 'bank')
      .reduce((sum, b) => sum + b.balance, 0);
  }, [myBuckets]);

  // Locked savings = Kuri, Gold Schemes & Fixed Reserves (Accumulating savings asset)
  const myLockedSavingsTotal = useMemo(() => {
    return myBuckets
      .filter((b) => b.type === 'kuri' || b.type === 'gold_scheme' || b.type === 'fixed_savings')
      .reduce((sum, b) => sum + b.balance, 0);
  }, [myBuckets]);

  const partnerLiquidTotal = useMemo(() => {
    return partnerBuckets
      .filter((b) => b.type === 'cash' || b.type === 'bank')
      .reduce((sum, b) => sum + b.balance, 0);
  }, [partnerBuckets]);

  // Net saved calculation
  const incomePaise = monthSummary?.totalIncome ?? 0;
  const expensePaise = monthSummary?.totalExpense ?? 0;
  const netSavedPaise = monthSummary?.netSavings ?? (incomePaise - expensePaise);
  const savingsRate = incomePaise > 0 && netSavedPaise >= 0
    ? Math.round((netSavedPaise / incomePaise) * 100)
    : null;

  const monthCategories = categoryData?.items || [];

  if (authLoading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-background text-muted">
        <div className="flex items-center gap-3">
          <RefreshCw className="animate-spin h-5 w-5 text-primary" />
          <span className="text-sm font-medium text-foreground">Loading Vault...</span>
        </div>
      </div>
    );
  }

  if (authError || !user) {
    return <WelcomeGuideView isAuthenticated={false} sessionExpired />;
  }

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col antialiased">
      {/* Unified Responsive Top Navbar + Mobile Bottom Dock */}
      <AppNavbar
        onOpenIncome={() => handleOpenIncome()}
        onOpenExpense={() => handleOpenExpense()}
        onOpenTransfer={() => handleOpenTransfer()}
        onOpenInvite={() => {
          setInviteModalOpen(true);
          if (!activeInvite) handleCreateInvite();
        }}
      />

      {/* Main Content Workspace */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-24 sm:pb-10 w-full space-y-5 flex-1 min-w-0">
        {/* Live Alerts Banner (for loan / kuri dues) */}
        <DashboardAlertsBanner
          onOpenTransfer={(data) => handleOpenTransfer(data.toBucketId)}
        />

        {/* ========================================================
            COMPACT OVERVIEW BAR + MONTH CONTROLLER
           ======================================================== */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-foreground truncate">
              {user?.name ? `${user.name.split(' ')[0]}’s Cash Flow` : 'Cash Flow Overview'}
            </h1>
            <p className="text-xs text-muted mt-0.5">
              {formatMonthTitle(selectedMonth)} • {myBuckets.length} personal account
              {myBuckets.length === 1 ? '' : 's'}
              {partner ? ` • Linked with ${partner.name}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto max-w-full">
            <div className="inline-flex items-center gap-1 p-1 bg-card border border-border rounded-xl shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  setSelectedDay('');
                  setSelectedMonth((m) => addMonths(m, -1));
                }}
                className="p-2 sm:p-1.5 rounded-lg hover:bg-muted/15 text-foreground transition-colors cursor-pointer"
                title="Previous Month"
                aria-label="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5 px-2 sm:px-3 text-xs sm:text-sm font-bold text-foreground whitespace-nowrap">
                <Calendar className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                <span>{formatMonthTitle(selectedMonth)}</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedDay('');
                  setSelectedMonth((m) => addMonths(m, 1));
                }}
                className="p-2 sm:p-1.5 rounded-lg hover:bg-muted/15 text-foreground transition-colors cursor-pointer"
                title="Next Month"
                aria-label="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {selectedMonth !== currentMonth && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDay('');
                  setSelectedMonth(currentMonth);
                }}
                className="px-3 py-2 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold transition-colors cursor-pointer"
              >
                This Month
              </button>
            )}
          </div>
        </div>

        {/* ========================================================
            FINANCIAL KPI STRIP: 4 RESPONSIVE SUMMARY CARDS
           ======================================================== */}
        <section
          aria-label="Key Financial Summary"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
        >
          {/* 1. Spendable Liquid Cash (Cash in Hand & Bank Accounts) */}
          <div className="bg-gradient-to-br from-emerald-500/15 via-teal-500/5 to-card border border-emerald-500/30 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between min-w-0">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Available Cash & Bank
                </span>
                <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                  <Wallet className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
              <p className="text-xl sm:text-2xl font-extrabold text-foreground mt-2 font-mono tabular-nums tracking-tight truncate">
                {formatINR(myLiquidTotal)}
              </p>
            </div>
            <div className="text-[11px] text-muted mt-3 pt-2 border-t border-border/60 flex items-center justify-between gap-2 flex-wrap">
              <span>Bank &amp; Cash in hand</span>
              {partnerLiquidTotal > 0 ? (
                <span className="text-[10px] font-semibold text-purple-600 dark:text-purple-400 whitespace-nowrap">
                  +{formatINR(partnerLiquidTotal)} shared
                </span>
              ) : (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                  Spendable Now
                </span>
              )}
            </div>
          </div>

          {/* 2. Total Income */}
          <div className="bg-gradient-to-br from-blue-500/10 via-card to-card border border-blue-500/20 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between min-w-0">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Monthly Income
                </span>
                <span className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 shrink-0">
                  <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
              <p className="text-xl sm:text-2xl font-extrabold text-foreground mt-2 font-mono tabular-nums tracking-tight truncate">
                {formatINR(incomePaise)}
              </p>
            </div>
            <p className="text-[11px] text-muted mt-3 pt-2 border-t border-border/60">
              Inflow in {formatMonthTitle(selectedMonth)}
            </p>
          </div>

          {/* 3. Total Expense */}
          <div className="bg-gradient-to-br from-rose-500/10 via-card to-card border border-rose-500/20 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between min-w-0">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  Monthly Expenses
                </span>
                <span className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 shrink-0">
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
              <p className="text-xl sm:text-2xl font-extrabold text-foreground mt-2 font-mono tabular-nums tracking-tight truncate">
                {formatINR(expensePaise)}
              </p>
            </div>
            <p className="text-[11px] text-muted mt-3 pt-2 border-t border-border/60">
              Household bills, groceries &amp; spending
            </p>
          </div>

          {/* 4. Net Saved / Remaining Balance */}
          <div
            className={`bg-gradient-to-br ${
              netSavedPaise >= 0
                ? 'from-indigo-500/10 via-card to-card border-indigo-500/20'
                : 'from-amber-500/10 via-card to-card border-amber-500/20'
            } border rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between min-w-0`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    netSavedPaise >= 0
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {netSavedPaise >= 0 ? 'Net Savings' : 'Net Deficit'}
                </span>
                <span className="p-1.5 rounded-lg bg-card text-foreground shrink-0">
                  <PiggyBank className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
              <p
                className={`text-xl sm:text-2xl font-extrabold mt-2 font-mono tabular-nums tracking-tight truncate ${
                  netSavedPaise >= 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {formatINR(Math.abs(netSavedPaise))}
              </p>
            </div>
            <div className="text-[11px] text-muted mt-3 pt-2 border-t border-border/60 flex items-center justify-between gap-2">
              <span>{netSavedPaise >= 0 ? 'Monthly surplus' : 'Expenses exceeded income'}</span>
              {savingsRate !== null && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                  {savingsRate}% saved
                </span>
              )}
            </div>
          </div>
        </section>

        {/* ========================================================
            LAPTOP BENTO WORKSPACE: 5/7 SPLIT (STACKED ON MOBILE)
           ======================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN (lg: 5 cols): Accounts & Balances + Spending by Category */}
          <div className="lg:col-span-5 space-y-5 min-w-0">
            {/* ACCOUNTS & BALANCES */}
            <section className="bg-card border border-border rounded-2xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0">
              <div className="space-y-2.5 pb-3.5 border-b border-border">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    <span>Accounts &amp; Balances</span>
                  </h2>
                  <Link
                    href="/buckets"
                    className="text-xs font-semibold text-primary hover:underline whitespace-nowrap shrink-0"
                  >
                    Manage →
                  </Link>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[11px] font-medium">
                    Spendable: <strong className="font-mono font-bold">{formatINR(myLiquidTotal)}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[11px] font-medium">
                    Locked: <strong className="font-mono font-bold">{formatINR(myLockedSavingsTotal)}</strong>
                  </span>
                </div>
              </div>

              {/* My Accounts List */}
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
                  My Accounts ({myBuckets.length})
                </span>

                {myBuckets.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-border text-center text-xs text-muted space-y-2">
                    <p>No active accounts yet.</p>
                    <Link
                      href="/buckets"
                      className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
                    >
                      + Create Account
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {myBuckets.map((b) => {
                      const badge = getBucketTypeBadge(b.type);
                      return (
                        <div
                          key={b.id}
                          className="p-3 rounded-xl bg-background border border-border flex items-center justify-between gap-2.5 min-w-0 hover:border-primary/40 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <span className="text-xl shrink-0" aria-hidden="true">
                              {getBucketIcon(b.type)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <h3 className="text-xs font-bold text-foreground truncate" title={b.name}>
                                {b.name}
                              </h3>
                              <span className={`inline-block mt-0.5 text-[10px] px-1.5 py-0.2 rounded font-semibold ${badge.bg}`}>
                                {badge.label}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <p className="text-xs sm:text-sm font-extrabold text-foreground font-mono tabular-nums whitespace-nowrap mr-1">
                              {formatINR(b.balance)}
                            </p>

                            <button
                              type="button"
                              onClick={() => handleOpenTransfer(b.id)}
                              className="p-1.5 rounded-lg bg-muted/10 hover:bg-muted/20 text-muted hover:text-foreground transition-colors cursor-pointer"
                              title={`Transfer from/to ${b.name}`}
                              aria-label={`Transfer from or to ${b.name}`}
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenIncome(b.id)}
                              className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 transition-colors cursor-pointer"
                              title={`Deposit to ${b.name}`}
                              aria-label={`Deposit income to ${b.name}`}
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Partner & Shared Accounts List */}
              {partnerBuckets.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-border">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Shared ({partner?.name || 'Partner'})</span>
                  </span>
                  <div className="space-y-2">
                    {partnerBuckets.map((b) => {
                      const badge = getBucketTypeBadge(b.type);
                      return (
                        <div
                          key={b.id}
                          className="p-3 rounded-xl bg-purple-500/5 border border-purple-500/20 flex items-center justify-between gap-2.5 min-w-0"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <span className="text-xl shrink-0" aria-hidden="true">
                              {getBucketIcon(b.type)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <h3 className="text-xs font-bold text-foreground truncate" title={b.name}>
                                {b.name}
                              </h3>
                              <div className="flex items-center gap-1 flex-wrap mt-0.5">
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-500/10 text-purple-600 dark:text-purple-400 font-semibold">
                                  Shared
                                </span>
                                <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${badge.bg}`}>
                                  {badge.label}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <p className="text-xs sm:text-sm font-extrabold text-foreground font-mono tabular-nums whitespace-nowrap mr-1">
                              {formatINR(b.balance)}
                            </p>
                            <button
                              type="button"
                              onClick={() => handleOpenTransfer(b.id)}
                              className="p-1.5 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 transition-colors cursor-pointer"
                              title={`Transfer to/from ${b.name}`}
                              aria-label={`Transfer with ${b.name}`}
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* SPENDING BY CATEGORY */}
            <section className="bg-card border border-border rounded-2xl p-4 sm:p-5 shadow-xs min-w-0">
              <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-border">
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-rose-500 shrink-0" aria-hidden="true" />
                    <span>Spending by Category</span>
                  </h2>
                  <p className="text-[11px] text-muted mt-0.5">
                    Click a category to filter transactions
                  </p>
                </div>
                <Link
                  href="/dashboard"
                  className="text-xs font-semibold text-primary hover:underline whitespace-nowrap shrink-0"
                >
                  Charts →
                </Link>
              </div>

              <div className="mt-4">
                {categoriesLoading ? (
                  <div className="space-y-3 animate-pulse">
                    <div className="h-4 bg-muted/20 rounded-md w-full" />
                    <div className="h-4 bg-muted/20 rounded-md w-3/4" />
                  </div>
                ) : monthCategories.length === 0 ? (
                  <div className="text-center py-6 text-muted space-y-2.5">
                    <p className="text-xs">
                      No expenses recorded for {formatMonthTitle(selectedMonth)} yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleOpenExpense()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Record First Expense</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {monthCategories.map((cat) => {
                      const percentage = cat.percentage;
                      const isSelected = filterCategory === cat.category;
                      return (
                        <button
                          key={cat.category}
                          type="button"
                          onClick={() =>
                            setFilterCategory((prev) =>
                              prev === cat.category ? 'all' : cat.category
                            )
                          }
                          className={`w-full text-left p-2 rounded-xl transition-colors cursor-pointer space-y-1.5 border ${
                            isSelected
                              ? 'bg-rose-500/8 border-rose-500/30'
                              : 'border-transparent hover:bg-muted/10'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold min-w-0">
                            <span className="text-foreground truncate">{cat.category}</span>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-muted font-mono text-[11px]">{percentage}%</span>
                              <span className="text-foreground font-mono font-bold whitespace-nowrap">
                                {formatINR(cat.amount)}
                              </span>
                            </div>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-muted/20 overflow-hidden">
                            <div
                              className="h-full bg-rose-500 rounded-full transition-all duration-300"
                              style={{ width: `${Math.min(100, Math.max(3, percentage))}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN (lg: 7 cols): LIVE TRANSACTIONS FEED */}
          <section className="lg:col-span-7 bg-card border border-border rounded-2xl p-4 sm:p-5 shadow-xs space-y-4 min-w-0">
            {/* Transactions Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-border">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    <span>Transactions</span>
                  </h2>
                  <Link
                    href="/transactions"
                    className="text-[11px] font-semibold text-primary hover:underline whitespace-nowrap"
                  >
                    Full Ledger →
                  </Link>
                </div>
                <p className="text-[11px] text-muted mt-0.5">
                  {selectedDay
                    ? `Records for ${new Date(selectedDay).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}`
                    : `Records for ${formatMonthTitle(selectedMonth)}`}
                </p>
              </div>

              {/* Compact Date Filter */}
              <div className="inline-flex items-center gap-1.5 bg-background border border-border rounded-xl px-2.5 py-1.5 text-xs self-start sm:self-auto max-w-full">
                <Calendar className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                <input
                  type="date"
                  value={selectedDay}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedDay(val);
                    if (val) {
                      setSelectedMonth(val.substring(0, 7));
                    }
                  }}
                  className="bg-transparent border-none text-foreground font-semibold text-xs focus:outline-hidden cursor-pointer min-w-0 max-w-[125px]"
                  title="Filter by specific date"
                  aria-label="Filter by date"
                />
                {selectedDay ? (
                  <button
                    type="button"
                    onClick={() => setSelectedDay('')}
                    className="text-[11px] font-bold text-rose-500 hover:text-rose-600 px-1.5 py-0.5 rounded cursor-pointer whitespace-nowrap shrink-0"
                    title="Clear to view All Month"
                  >
                    ✕ All Month
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDay(todayIsoDate);
                      setSelectedMonth(todayIsoDate.substring(0, 7));
                    }}
                    className="text-[11px] font-bold text-primary hover:text-primary/80 bg-primary/10 px-2 py-0.5 rounded-md cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Today
                  </button>
                )}
              </div>
            </div>

            {/* Filter Strip Row 1: Member Scope Pills + Dynamic Summary */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0">
              {partner ? (
                <div className="inline-flex max-w-full overflow-x-auto no-scrollbar p-1 bg-background border border-border rounded-xl shadow-2xs self-start">
                  <button
                    type="button"
                    onClick={() => setFilterOwner('me')}
                    className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      filterOwner === 'me'
                        ? 'bg-emerald-600 text-white shadow-xs font-bold'
                        : 'text-muted hover:text-foreground'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>My Transactions</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFilterOwner('partner')}
                    className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      filterOwner === 'partner'
                        ? 'bg-purple-600 text-white shadow-xs font-bold'
                        : 'text-muted hover:text-foreground'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{partner.name}&apos;s</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFilterOwner('all')}
                    className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      filterOwner === 'all'
                        ? 'bg-primary text-primary-foreground shadow-xs font-bold'
                        : 'text-muted hover:text-foreground'
                    }`}
                  >
                    <span>All</span>
                  </button>
                </div>
              ) : (
                <span className="text-xs font-medium text-muted">
                  {filteredMetrics.count} recorded entries
                </span>
              )}

              {/* Active Filtered Total Pill */}
              <div className="self-start sm:self-auto shrink-0">
                {filterType === 'expense' && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 font-bold text-xs whitespace-nowrap">
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Expenses:</span>
                    <span className="font-mono">{formatINR(filteredMetrics.expenseSum)}</span>
                  </div>
                )}
                {filterType === 'income' && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold text-xs whitespace-nowrap">
                    <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Income:</span>
                    <span className="font-mono">{formatINR(filteredMetrics.incomeSum)}</span>
                  </div>
                )}
                {filterType === 'transfer' && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 font-bold text-xs whitespace-nowrap">
                    <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Moved:</span>
                    <span className="font-mono">{formatINR(filteredMetrics.transferSum)}</span>
                  </div>
                )}
                {filterType === 'all' && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-muted/15 border border-border text-foreground font-semibold text-xs whitespace-nowrap">
                    <span>
                      {filterOwner === 'me'
                        ? 'My Net Flow:'
                        : filterOwner === 'partner'
                        ? `${partner?.name || 'Partner'}'s Net:`
                        : 'Net Flow:'}
                    </span>
                    <span
                      className={`font-mono font-bold ${
                        filteredMetrics.netSum >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {filteredMetrics.netSum >= 0 ? '+' : ''}
                      {formatINR(filteredMetrics.netSum)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Filter Strip Row 2: Search + Type Tabs */}
            <div className="flex flex-col md:flex-row md:items-center gap-2.5 min-w-0">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  placeholder="Search note, description, or category..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground focus:outline-hidden focus:border-primary"
                />
              </div>

              <div className="inline-flex max-w-full overflow-x-auto no-scrollbar items-center gap-1 p-1 bg-background border border-border rounded-xl self-start md:self-auto">
                {(
                  [
                    { key: 'all', label: 'All' },
                    { key: 'income', label: '+ Income' },
                    { key: 'expense', label: '- Expense' },
                    { key: 'transfer', label: '⇄ Transfer' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilterType(tab.key)}
                    className={`text-xs px-2.5 py-1.5 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      filterType === tab.key
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted hover:text-foreground'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Category Filter Badge */}
            {filterCategory !== 'all' && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted">Filtered by category:</span>
                <button
                  type="button"
                  onClick={() => setFilterCategory('all')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-semibold cursor-pointer"
                >
                  <span>{filterCategory}</span>
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Transactions Feed */}
            <div className="space-y-2.5 pt-1">
              {txLoading ? (
                <div className="space-y-2.5 py-2">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-16 bg-muted/15 rounded-xl animate-pulse" />
                  ))}
                </div>
              ) : transactions.length === 0 ? (
                <div className="text-center py-10 px-3 text-muted space-y-2.5">
                  <p className="text-xs">
                    {filterOwner === 'me'
                      ? 'No transactions recorded by you for this period.'
                      : filterOwner === 'partner'
                      ? `No transactions recorded by ${partner?.name || 'Partner'} for this period.`
                      : 'No transactions found for this period.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenIncome()}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      + Add Income
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenExpense()}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                    >
                      - Record Expense
                    </button>
                  </div>
                </div>
              ) : (
                transactions.map((tx) => {
                  const isIncome = tx.type === 'income';
                  const isExpense = tx.type === 'expense';
                  const isTransfer = tx.type === 'transfer';
                  const isCreator = tx.createdBy === user?.id;
                  const isVoided = tx.status === 'voided';

                  const formattedDate = new Date(tx.date).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={tx.id}
                      className={`p-3 sm:p-3.5 rounded-xl bg-background border border-border flex items-start sm:items-center justify-between gap-2.5 sm:gap-3 transition-colors min-w-0 ${
                        isVoided ? 'opacity-40 line-through' : 'hover:border-primary/30'
                      }`}
                    >
                      {/* Left: Icon & Details */}
                      <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                        <div
                          className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-white shrink-0 ${
                            isIncome
                              ? 'bg-emerald-600'
                              : isExpense
                              ? 'bg-rose-600'
                              : 'bg-blue-600'
                          }`}
                        >
                          {isIncome && <ArrowDownLeft className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />}
                          {isExpense && <ArrowUpRight className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />}
                          {isTransfer && <ArrowRightLeft className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />}
                        </div>

                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-foreground break-words">
                              {tx.category || (isTransfer ? 'Transfer' : 'Transaction')}
                            </span>
                            <span
                              className={`text-[10px] px-1.5 py-0.2 rounded font-semibold shrink-0 ${
                                isCreator
                                  ? 'bg-primary/10 text-primary'
                                  : 'bg-purple-500/10 text-purple-600 dark:text-purple-400'
                              }`}
                            >
                              {isCreator ? 'You' : partner?.name || 'Partner'}
                            </span>
                          </div>

                          <p className="text-[11px] text-muted flex items-center gap-x-1.5 gap-y-0.5 flex-wrap">
                            <span className="whitespace-nowrap">{formattedDate}</span>
                            <span aria-hidden="true">•</span>
                            <span className="break-words">
                              {isIncome && `To: ${tx.toBucketName || 'Account'}`}
                              {isExpense && `From: ${tx.fromBucketName || 'Account'}`}
                              {isTransfer &&
                                `${tx.fromBucketName || 'Account'} → ${tx.toBucketName || 'Account'}`}
                            </span>
                          </p>

                          {tx.purpose && (
                            <p className="text-[11px] text-foreground/80 italic break-words">
                              &ldquo;{tx.purpose}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Right: Amount & Creator Edit/Void Actions */}
                      <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1 sm:gap-2 shrink-0">
                        <div className="text-right">
                          <p
                            className={`text-xs sm:text-sm font-extrabold font-mono tabular-nums whitespace-nowrap ${
                              isIncome
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : isExpense
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-blue-600 dark:text-blue-400'
                            }`}
                          >
                            {isIncome && '+ '}
                            {isExpense && '- '}
                            {isTransfer && '⇄ '}
                            {formatINR(tx.amount)}
                          </p>
                          {isVoided && (
                            <span className="text-[10px] text-rose-500 font-bold uppercase">
                              Voided
                            </span>
                          )}
                        </div>

                        {isCreator && !isVoided && (
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTx(tx);
                                setTxModalMode(tx.type as 'income' | 'expense' | 'transfer');
                                setTxModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                              title="Edit this entry"
                              aria-label="Edit transaction"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleVoid(tx.id)}
                              disabled={voidingId === tx.id}
                              className="p-1.5 rounded-lg text-muted hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              title="Void this entry"
                              aria-label="Void transaction"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Transaction Modal */}
      <TransactionModal
        isOpen={txModalOpen}
        onClose={() => {
          setEditingTx(null);
          setTxModalOpen(false);
        }}
        buckets={buckets}
        initialMode={txModalMode}
        preselectedBucketId={preselectedBucketId}
        partnerName={partner?.name}
        editingTransaction={editingTx}
      />

      {/* Connect Partner Modal */}
      {inviteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md bg-card text-card-foreground rounded-3xl shadow-2xl border border-border p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-primary shrink-0" />
                <h3 className="text-base font-bold text-foreground">Invite Your Partner</h3>
              </div>
              <button
                type="button"
                onClick={() => setInviteModalOpen(false)}
                className="p-1.5 rounded-xl text-muted hover:text-foreground cursor-pointer"
                aria-label="Close invite dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-muted leading-relaxed">
              Share this invite link with your spouse or family partner. Once they register using
              this link, you will both track shared accounts, cash flow, and household expenses
              together seamlessly.
            </p>

            {inviteError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 text-xs font-medium">
                {inviteError}
              </div>
            )}

            {generatingInvite ? (
              <div className="p-4 rounded-xl bg-muted/15 text-center text-xs text-muted animate-pulse">
                Generating unique invite link...
              </div>
            ) : activeInvite ? (
              <div className="space-y-3 pt-2">
                <div className="p-3 rounded-xl bg-background border border-border text-xs font-mono break-all text-muted">
                  {getEffectiveInviteUrl(activeInvite)}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="py-2.5 px-3 rounded-xl bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Copied!' : 'Copy Link'}</span>
                  </button>

                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Hi! Join my Vault to track our family cash flow and expenses together: ${getEffectiveInviteUrl(activeInvite)}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <Send className="w-4 h-4" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleCreateInvite}
                className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold cursor-pointer"
              >
                Generate Invite Link
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
