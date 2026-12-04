'use client';

/**
 * Client Component: WelcomeGuideView
 *
 * Interactive User Manual & Visual Onboarding Page for Vault:
 * - Displayed on `/` for new / signed-out visitors (with prominent top-navbar Login button)
 * - Accessible anytime at `/guide` for signed-in household members
 * - Features step-by-step instructions on WHAT to create and WHERE to create it,
 *   interactive theme-aware screen previews matching Vault's exact UI, privacy tier guide,
 *   and zero horizontal overflow down to 320px viewports.
 */

import React, { useState } from 'react';
import Link from 'next/link';
import { AppNavbar } from './AppNavbar';
import { ThemeToggle } from './ThemeToggle';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowRightLeft,
  ArrowUpRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Coins,
  CreditCard,
  Eye,
  HelpCircle,
  Landmark,
  Layers,
  Lock,
  LogIn,
  Pencil,
  PiggyBank,
  Receipt,
  Shield,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
  AlertTriangle,
  Banknote,
} from 'lucide-react';

interface WelcomeGuideViewProps {
  isAuthenticated?: boolean;
  sessionExpired?: boolean;
}

type PreviewTab = 'overview' | 'buckets' | 'transfers' | 'plans';

const PREVIEW_TABS: Array<{ id: PreviewTab; label: string; badge: string }> = [
  { id: 'overview', label: '1. Overview', badge: '/' },
  { id: 'buckets', label: '2. Accounts', badge: '/buckets' },
  { id: 'transfers', label: '3. Transfers & Loans', badge: '⇄ Rule' },
  { id: 'plans', label: '4. Chit Funds & Plans', badge: '/plans' },
];

export function WelcomeGuideView({
  isAuthenticated = false,
  sessionExpired = false,
}: WelcomeGuideViewProps) {
  const [activePreview, setActivePreview] = useState<PreviewTab>('overview');

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col antialiased">
      {/* Header: Authenticated Navbar vs Public Navbar with Top Login Button */}
      {isAuthenticated ? (
        <AppNavbar />
      ) : (
        <header className="border-b border-border bg-card/90 backdrop-blur-md sticky top-0 z-40 transition-colors">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3 min-w-0">
            {/* Brand */}
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <Link
                href="/"
                className="flex items-center gap-2 shrink-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-primary/10 border border-primary/25 text-primary font-bold flex items-center justify-center text-sm sm:text-base shadow-xs">
                  V
                </div>
                <span className="text-sm sm:text-base font-bold tracking-tight text-foreground">
                  Vault
                </span>
              </Link>
              <span className="hidden sm:inline-flex items-center gap-1 text-[10px] uppercase font-mono px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold whitespace-nowrap">
                <BookOpen className="w-3 h-3" aria-hidden="true" />
                User Manual
              </span>
            </div>

            {/* Desktop Guide Section Links */}
            <nav aria-label="User guide sections" className="hidden lg:flex items-center gap-1">
              <a
                href="#how-it-works"
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-muted hover:text-foreground hover:bg-muted/10 transition-colors whitespace-nowrap"
              >
                How It Works
              </a>
              <a
                href="#screen-previews"
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-muted hover:text-foreground hover:bg-muted/10 transition-colors whitespace-nowrap"
              >
                Screen Previews
              </a>
              <a
                href="#where-to-create"
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-muted hover:text-foreground hover:bg-muted/10 transition-colors whitespace-nowrap"
              >
                Where to Create
              </a>
              <a
                href="#golden-rules"
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-muted hover:text-foreground hover:bg-muted/10 transition-colors whitespace-nowrap"
              >
                Pro Tips &amp; Privacy
              </a>
            </nav>

            {/* Right: Theme Toggle + Top Login & Register Buttons */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <ThemeToggle />

              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-bold shadow-xs transition-colors whitespace-nowrap min-h-[36px]"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Log In</span>
              </Link>

              <Link
                href="/register"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-background hover:bg-muted/15 text-foreground text-xs font-semibold transition-colors whitespace-nowrap min-h-[36px]"
              >
                <UserPlus className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                <span>Create Account</span>
              </Link>
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main
        className={`flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 pt-6 sm:pt-10 space-y-12 sm:space-y-16 min-w-0 ${
          isAuthenticated ? 'pb-24 sm:pb-14' : 'pb-14'
        }`}
      >
        {/* Session Expired Alert if returning from invalid token */}
        {sessionExpired && (
          <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
              <span>
                Your previous session has expired. Click <strong>Log In</strong> to open your accounts.
              </span>
            </div>
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0 whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Log In Now</span>
            </Link>
          </div>
        )}

        {/* ========================================================
            SECTION 1: HERO + INTERACTIVE APP SCREEN SHOWCASE
           ======================================================== */}
        <section
          id="screen-previews"
          className="rounded-3xl bg-gradient-to-br from-card via-card to-primary/[0.04] border border-border/90 shadow-sm p-5 sm:p-7 lg:p-8 space-y-6 sm:space-y-7"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* Hero Intro */}
            <div className="lg:col-span-5 space-y-4 sm:space-y-5 min-w-0">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-[11px] font-bold">
                <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Vault User Manual &amp; Onboarding Guide</span>
              </div>

              <h1 className="text-[clamp(1.625rem,1.2rem+1.5vw,2.25rem)] font-extrabold tracking-tight text-foreground leading-[1.15]">
                Family Cash Flow, Accounts &amp; Savings Plans — Made Crystal Clear
              </h1>

              <p className="text-xs sm:text-sm text-muted leading-relaxed">
                Welcome to <strong className="text-foreground">Vault</strong>! Whether you are logging
                daily groceries, separating locked emergency reserves, tracking rotating chit funds (Kuri)
                &amp; gold schemes, or sharing joint expenses with your partner — this guide shows you{' '}
                <strong className="text-foreground">exactly what to create and where</strong>.
              </p>

              {/* Hero Action Buttons */}
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  {isAuthenticated ? (
                    <Link
                      href="/"
                      className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground text-xs sm:text-sm font-bold shadow-sm transition-colors"
                    >
                      <span>Go to Cash Flow Overview</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  ) : (
                    <>
                      <Link
                        href="/login"
                        className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground text-xs sm:text-sm font-bold shadow-sm transition-colors"
                      >
                        <LogIn className="w-4 h-4" aria-hidden="true" />
                        <span>Log In to Vault</span>
                      </Link>
                      <Link
                        href="/register"
                        className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl border border-border bg-background/70 hover:bg-muted/15 text-foreground text-xs sm:text-sm font-bold transition-colors"
                      >
                        <UserPlus className="w-4 h-4 text-primary" aria-hidden="true" />
                        <span>New Member? Sign Up</span>
                      </Link>
                    </>
                  )}
                </div>

                <div>
                  <a
                    href="#where-to-create"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline underline-offset-4 transition-colors"
                  >
                    <span>Read Step-by-Step Guide ↓</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Right Column: Interactive Visual Screen Previews */}
            <div className="lg:col-span-7 min-w-0">
              <div className="rounded-2xl border border-border bg-background/70 shadow-md overflow-clip">
                {/* Mock Browser Top Bar */}
                <div className="px-3.5 sm:px-4 py-2.5 border-b border-border bg-card flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 shrink-0 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500/70" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500/70" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/70" />
                    <span className="ml-2 text-[11px] font-mono text-muted truncate max-w-[170px] sm:max-w-none">
                      Inside Vault — Live Screen Preview
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                    Interactive Tour
                  </span>
                </div>

                {/* Screen Switcher Tabs */}
                <div
                  role="tablist"
                  aria-label="App screen previews"
                  className="flex items-center gap-1 px-3 py-2 border-b border-border bg-card/60 overflow-x-auto no-scrollbar"
                >
                  {PREVIEW_TABS.map((tab) => {
                    const isSelected = activePreview === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => setActivePreview(tab.id)}
                        className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
                          isSelected
                            ? 'bg-primary/10 text-primary border-primary/30 font-bold'
                            : 'border-transparent text-muted hover:text-foreground hover:bg-muted/10'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-card border border-border text-muted">
                          {tab.badge}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Preview Viewport */}
                <div className="p-3.5 sm:p-5 bg-background/50 min-h-[296px]">
                {activePreview === 'overview' && (
                  <div className="space-y-3.5 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <p className="text-xs font-bold text-foreground">Overview Command Center (/)</p>
                        <p className="text-[11px] text-muted">
                          Shows instant spendable cash in your bank &amp; wallet (excludes Locked Reserves &amp; Chit Funds)
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold">+ Income</span>
                        <span className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold">- Expense</span>
                        <span className="px-2 py-1 rounded-lg bg-blue-600 text-white text-[10px] font-bold">⇄ Transfer</span>
                      </div>
                    </div>

                    {/* Mini KPI Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 min-w-0">
                        <span className="text-[9px] font-bold uppercase text-emerald-700 dark:text-emerald-400 block truncate">
                          Available Cash
                        </span>
                        <span className="text-[13px] font-extrabold font-mono text-foreground block truncate">₹14,500.00</span>
                        <span className="text-[9px] text-muted block truncate">Spendable Now</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 min-w-0">
                        <span className="text-[9px] font-bold uppercase text-blue-600 dark:text-blue-400 block truncate">
                          Monthly Income
                        </span>
                        <span className="text-[13px] font-extrabold font-mono text-foreground block truncate">₹45,000.00</span>
                        <span className="text-[9px] text-muted block truncate">Salary &amp; inflow</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 min-w-0">
                        <span className="text-[9px] font-bold uppercase text-rose-600 dark:text-rose-400 block truncate">
                          Monthly Expense
                        </span>
                        <span className="text-[13px] font-extrabold font-mono text-foreground block truncate">₹15,500.00</span>
                        <span className="text-[9px] text-muted block truncate">Bills &amp; groceries</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 min-w-0">
                        <span className="text-[9px] font-bold uppercase text-indigo-600 dark:text-indigo-400 block truncate">
                          Net Savings
                        </span>
                        <span className="text-[13px] font-extrabold font-mono text-indigo-600 dark:text-indigo-400 block truncate">₹29,500.00</span>
                        <span className="text-[9px] text-muted block truncate">66% saved</span>
                      </div>
                    </div>

                    {/* Split Accounts + Transactions Preview */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-6 p-3 rounded-xl bg-card border border-border space-y-2 min-w-0">
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="font-bold text-foreground truncate">My Accounts</span>
                          <span className="text-amber-600 dark:text-amber-400 font-semibold shrink-0">Locked: ₹30,000</span>
                        </div>
                        <div className="p-2 rounded-lg bg-background border border-border flex items-center justify-between gap-2 text-[11px] min-w-0">
                          <span className="truncate min-w-0">🏛️ Primary Bank <em className="text-[9px] text-blue-500 not-italic">(Bank)</em></span>
                          <strong className="font-mono shrink-0">₹12,500</strong>
                        </div>
                        <div className="p-2 rounded-lg bg-background border border-border flex items-center justify-between gap-2 text-[11px] min-w-0">
                          <span className="truncate min-w-0">🛡️ Emergency Reserve <em className="text-[9px] text-indigo-500 not-italic">(Fixed)</em></span>
                          <strong className="font-mono shrink-0">₹20,000</strong>
                        </div>
                        <div className="p-2 rounded-lg bg-background border border-border flex items-center justify-between gap-2 text-[11px] min-w-0">
                          <span className="truncate min-w-0">🪙 Monthly Chit <em className="text-[9px] text-amber-500 not-italic">(Locked)</em></span>
                          <strong className="font-mono shrink-0">₹10,000</strong>
                        </div>
                      </div>

                      <div className="sm:col-span-6 p-3 rounded-xl bg-card border border-border space-y-2 min-w-0">
                        <div className="flex items-center justify-between gap-1 flex-wrap">
                          <div className="inline-flex gap-1 text-[9px] font-bold">
                            <span className="px-2 py-0.5 rounded bg-emerald-600 text-white">My Transactions</span>
                            <span className="px-2 py-0.5 rounded bg-muted/15 text-muted">Partner&apos;s</span>
                            <span className="px-2 py-0.5 rounded bg-muted/15 text-muted">All</span>
                          </div>
                          <span className="text-[10px] text-muted">Default: Own view</span>
                        </div>
                        <div className="p-2 rounded-lg bg-background border border-border flex items-center justify-between gap-2 text-[11px] min-w-0">
                          <div className="min-w-0">
                            <p className="font-bold text-foreground truncate">Groceries <span className="text-[9px] px-1 rounded bg-primary/10 text-primary">You</span></p>
                            <p className="text-[10px] text-muted truncate">Primary Bank • &quot;Weekly Market&quot;</p>
                          </div>
                          <span className="font-mono font-bold text-rose-500 shrink-0">- ₹850.00</span>
                        </div>
                        <div className="p-2 rounded-lg bg-background border border-border flex items-center justify-between gap-2 text-[11px] min-w-0">
                          <div className="min-w-0">
                            <p className="font-bold text-foreground truncate">Transfer <span className="text-[9px] px-1 rounded bg-primary/10 text-primary">You</span></p>
                            <p className="text-[10px] text-muted truncate">Primary Bank → Loans Lent</p>
                          </div>
                          <span className="font-mono font-bold text-blue-500 shrink-0">⇄ ₹1,000.00</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activePreview === 'buckets' && (
                  <div className="space-y-3.5 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <p className="text-xs font-bold text-foreground">Accounts &amp; Privacy (/buckets → + Add Bucket)</p>
                        <p className="text-[11px] text-muted">
                          Every rupee lives in a typed account. You control what your partner can view.
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-primary text-primary-foreground text-[10px] font-bold">
                        + Add Bucket
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="p-3 rounded-xl bg-card border border-border space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-bold">
                            👥 Shared
                          </span>
                          <span className="text-[9px] text-muted">Bank</span>
                        </div>
                        <p className="text-xs font-bold text-foreground">Joint Household Bank</p>
                        <p className="text-sm font-extrabold font-mono text-foreground">₹25,400.00</p>
                        <p className="text-[10px] text-muted">Partner sees balance &amp; full transactions.</p>
                      </div>

                      <div className="p-3 rounded-xl bg-card border border-border space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold">
                            👁️ Balance Only
                          </span>
                          <span className="text-[9px] text-muted">Fixed Savings</span>
                        </div>
                        <p className="text-xs font-bold text-foreground">Emergency Reserve</p>
                        <p className="text-sm font-extrabold font-mono text-foreground">₹20,000.00</p>
                        <p className="text-[10px] text-muted">Partner sees balance only — zero transaction notes.</p>
                      </div>

                      <div className="p-3 rounded-xl bg-card border border-border space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 font-bold">
                            🔒 Private
                          </span>
                          <span className="text-[9px] text-muted">Cash</span>
                        </div>
                        <p className="text-xs font-bold text-foreground">Personal Cash Wallet</p>
                        <p className="text-sm font-extrabold font-mono text-foreground">₹2,000.00</p>
                        <p className="text-[10px] text-muted">100% hidden from partner queries &amp; totals.</p>
                      </div>
                    </div>
                  </div>
                )}

                {activePreview === 'transfers' && (
                  <div className="space-y-3.5 animate-in fade-in duration-150">
                    <div>
                      <p className="text-xs font-bold text-foreground">Transfers vs Expenses — Golden Accounting Rule</p>
                      <p className="text-[11px] text-muted">
                        When lending money, setting aside Emergency Reserves, or contributing to a Chit Fund, always use <strong>⇄ Transfer</strong>!
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-xl bg-rose-500/8 border border-rose-500/25 space-y-2">
                        <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 text-xs font-bold">
                          <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Common Mistake</span>
                        </div>
                        <p className="text-[11px] text-foreground">
                          Creating a <strong>Loan Given</strong> bucket with <em>Opening Balance ₹1,000</em> OR logging a loan as <strong>- Expense</strong>:
                        </p>
                        <ul className="text-[11px] text-muted space-y-1 list-disc pl-4">
                          <li>Opening Balance will not deduct ₹1,000 from your Bank account.</li>
                          <li>Logging as Expense makes monthly spending look artificially high.</li>
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-xl bg-emerald-500/8 border border-emerald-500/25 space-y-2">
                        <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
                          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Right Way in Vault</span>
                        </div>
                        <p className="text-[11px] text-foreground">
                          Create <strong>Loan Receivable</strong> with <strong>₹0</strong> opening balance, then click <strong>⇄ Transfer</strong>:
                        </p>
                        <div className="p-2 rounded-lg bg-card border border-border text-[11px] font-mono space-y-1">
                          <div>1. Lend: Primary Bank ➔ Loans Lent (₹1,000)</div>
                          <div>2. Repaid: Loans Lent ➔ Primary Bank (₹1,000)</div>
                        </div>
                        <p className="text-[10px] text-muted">Your Bank balance stays exact &amp; monthly expenses remain 100% accurate!</p>
                      </div>
                    </div>
                  </div>
                )}

                {activePreview === 'plans' && (
                  <div className="space-y-3.5 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <p className="text-xs font-bold text-foreground">Chit Funds (Kuri), EMIs &amp; Gold Schemes (/plans → + New Plan)</p>
                        <p className="text-[11px] text-muted">
                          Automatic due-date reminders, shortfall checks, and 1-click installment payments.
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-primary text-primary-foreground text-[10px] font-bold">
                        + New Plan
                      </span>
                    </div>

                    {/* Sample Alert + Card */}
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
                        <span className="truncate text-foreground">
                          <strong>Monthly Chit Fund</strong> due in 2 days (₹1,000) • Bank Shortfall Check Ready
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-primary text-primary-foreground text-[10px] font-bold shrink-0">
                        Pay ₹1,000
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-card border border-border space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-xs font-bold text-foreground">Monthly Savings Chit Plan</span>
                          <span className="ml-2 text-[9px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold uppercase">
                            Chit Fund
                          </span>
                        </div>
                        <span className="text-xs font-mono font-bold text-foreground">55%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-muted/20 overflow-hidden">
                        <div className="h-full bg-primary rounded-full w-[55%]" />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-muted">
                        <span>Paid: <strong className="text-foreground">11 of 20</strong> installments</span>
                        <span>Asset Pool: <strong className="text-foreground">Monthly Chit Pool</strong></span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          </div>

          {/* Key Value Strip — Cleanly balanced across full hero width */}
          <div className="pt-5 sm:pt-6 border-t border-border/80 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div className="p-3.5 rounded-2xl bg-background/70 border border-border/80 flex items-center gap-3 min-w-0">
              <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                <Wallet className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground truncate">Real Cash Clarity</p>
                <p className="text-[11px] text-muted truncate">Spendable cash vs Locked reserves</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-background/70 border border-border/80 flex items-center gap-3 min-w-0">
              <span className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 shrink-0">
                <Lock className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground truncate">Partner Privacy</p>
                <p className="text-[11px] text-muted truncate">Shared, Balance-Only, or Private tiers</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-background/70 border border-border/80 flex items-center gap-3 min-w-0">
              <span className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                <PiggyBank className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground truncate">Chit &amp; EMI Alerts</p>
                <p className="text-[11px] text-muted truncate">Due reminders &amp; shortfall warnings</p>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================
            SECTION 2: QUICK 4-STEP SETUP FOR NEW MEMBERS
           ======================================================== */}
        <section id="how-it-works" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-border pb-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Quick Start Roadmap
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground mt-0.5">
                How to Get Started in 4 Simple Steps
              </h2>
            </div>
            <p className="text-xs text-muted">Takes under 2 minutes for your whole household</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                step: '01',
                title: 'Sign Up or Accept Invite',
                where: isAuthenticated ? 'Already Logged In ✓' : 'Top Bar → Log In / Create Account',
                desc: 'Create your own Vault account, or use your spouse/partner invite link to link both profiles into one secure household.',
                icon: UserPlus,
                accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
              },
              {
                step: '02',
                title: 'Create Your Accounts',
                where: 'Accounts (/buckets) → + Add Bucket',
                desc: 'Add your checking/savings bank accounts, Cash Wallet, Fixed Emergency Reserve, Chit Fund (Kuri) pools, or Loans Given/Taken.',
                icon: Layers,
                accent: 'text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20',
              },
              {
                step: '03',
                title: 'Log Daily Cash Flow',
                where: 'Top Bar → + Income / - Expense / ⇄ Transfer',
                desc: 'Record salary inflows, groceries/bills, and transfers between accounts. Keep expenses clean and bank balances synced.',
                icon: ArrowRightLeft,
                accent: 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20',
              },
              {
                step: '04',
                title: 'Schedule Chit Funds & EMIs',
                where: 'Plans (/plans) → + New Plan',
                desc: 'Set up monthly EMIs, Chit Funds (Kuri), or Gold schemes to unlock automated due alerts and shortfall warnings.',
                icon: Calendar,
                accent: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="p-4 sm:p-5 rounded-2xl bg-card border border-border shadow-2xs flex flex-col justify-between space-y-3 min-w-0 hover:border-primary/40 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`p-2 rounded-xl border ${item.accent}`}>
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <span className="text-xs font-mono font-bold text-muted">STEP {item.step}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-foreground">{item.title}</h3>
                    <p className="text-xs text-muted leading-relaxed">{item.desc}</p>
                  </div>

                  <div className="pt-2.5 border-t border-border/70">
                    <span className="text-[11px] font-semibold text-primary block break-words">
                      📍 {item.where}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ========================================================
            SECTION 3: WHERE & WHAT TO CREATE — COMPLETE USER MANUAL
           ======================================================== */}
        <section id="where-to-create" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-border pb-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Detailed Reference Manual
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground mt-0.5">
                Where &amp; What to Create Inside Vault
              </h2>
            </div>
            <p className="text-xs text-muted">
              Exact pages, buttons, and real examples for every feature
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* GUIDE CARD 1: ACCOUNTS & BUCKET TYPES */}
            <article className="p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs space-y-4 min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                    <Wallet className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-foreground">
                      1. Creating Accounts (Financial Buckets)
                    </h3>
                    <p className="text-xs text-muted">
                      Where: <strong className="text-foreground">Accounts page (`/buckets`) → + Add Bucket</strong>
                    </p>
                  </div>
                </div>
                {isAuthenticated && (
                  <Link
                    href="/buckets"
                    className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary text-xs font-bold whitespace-nowrap shrink-0 hover:bg-primary/20"
                  >
                    Open →
                  </Link>
                )}
              </div>

              <p className="text-xs text-muted leading-relaxed">
                Think of <strong className="text-foreground">Buckets</strong> as every physical wallet,
                bank account, locker reserve, chit fund, or loan you hold. Vault automatically separates{' '}
                <strong className="text-emerald-600 dark:text-emerald-400">Spendable Cash</strong> from{' '}
                <strong className="text-amber-600 dark:text-amber-400">Locked Assets</strong> based on the type you pick:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-background border border-border flex items-start gap-2">
                  <Banknote className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <strong className="text-foreground block">Cash / Wallet</strong>
                    <span className="text-[11px] text-muted">Spendable Now (physical cash in hand).</span>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-background border border-border flex items-start gap-2">
                  <Landmark className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <strong className="text-foreground block">Bank Account</strong>
                    <span className="text-[11px] text-muted">Spendable Now (Savings &amp; Checking accounts).</span>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-background border border-border flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <strong className="text-foreground block">Fixed Savings</strong>
                    <span className="text-[11px] text-muted">Locked Reserve (hidden from daily spendable cash).</span>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-background border border-border flex items-start gap-2">
                  <Coins className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <strong className="text-foreground block">Chit Fund (Kuri) / Gold Scheme</strong>
                    <span className="text-[11px] text-muted">Locked pool accumulating until payout or maturity.</span>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-background border border-border flex items-start gap-2 sm:col-span-2">
                  <ArrowRightLeft className="w-4 h-4 text-teal-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <strong className="text-foreground block">Loan Given (Receivable) / Loan Taken (Payable)</strong>
                    <span className="text-[11px] text-muted">
                      Track money lent to friends or family (create at ₹0, then Transfer from Bank) or debts you owe.
                    </span>
                  </div>
                </div>
              </div>
            </article>

            {/* GUIDE CARD 2: INCOME, EXPENSE & TRANSFERS */}
            <article className="p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs space-y-4 min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shrink-0">
                    <Receipt className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-foreground">
                      2. Logging Income, Expenses &amp; Transfers
                    </h3>
                    <p className="text-xs text-muted">
                      Where: <strong className="text-foreground">Top Navbar or Mobile Bottom Bar (`+ Income`, `- Expense`, `⇄ Transfer`)</strong>
                    </p>
                  </div>
                </div>
                {isAuthenticated && (
                  <Link
                    href="/transactions"
                    className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary text-xs font-bold whitespace-nowrap shrink-0 hover:bg-primary/20"
                  >
                    Ledger →
                  </Link>
                )}
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20 flex items-start gap-2.5">
                  <ArrowDownLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <strong className="text-foreground block">+ Income (Salary, Business, Gifts)</strong>
                    <span className="text-[11px] text-muted">
                      Pick the Bank/Cash account that received money. Increases both your Spendable Balance and Monthly Income.
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-rose-500/5 border border-rose-500/20 flex items-start gap-2.5">
                  <ArrowUpRight className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <strong className="text-foreground block">- Expense (Groceries, Bills, Shopping, School)</strong>
                    <span className="text-[11px] text-muted">
                      Pick paying account, category, and short note. Updates Spending by Category bars automatically.
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-blue-500/5 border border-blue-500/20 flex items-start gap-2.5">
                  <ArrowRightLeft className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <strong className="text-foreground block">⇄ Transfer (Savings, Lending, ATM Withdrawal)</strong>
                    <span className="text-[11px] text-muted">
                      Moves money between accounts (e.g. <em>Primary Bank → Emergency Reserve</em> or <em>Primary Bank → Loan Receivable</em>).
                      <strong> Excluded from monthly Expenses</strong> so reports stay true!
                    </span>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-muted flex items-center gap-1.5 pt-1">
                <Pencil className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                <span>
                  Entered something wrong? Click <strong>Edit (✏️)</strong> or <strong>Void (✕)</strong> on your transaction — Vault reverses it cleanly in the ledger!
                </span>
              </p>
            </article>

            {/* GUIDE CARD 3: PLANS, KURI & GOLD SCHEMES */}
            <article className="p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs space-y-4 min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                    <PiggyBank className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-foreground">
                      3. Managing Chit Funds (Kuri), EMIs &amp; Gold Schemes
                    </h3>
                    <p className="text-xs text-muted">
                      Where: <strong className="text-foreground">Plans page (`/plans`) → + New Plan</strong>
                    </p>
                  </div>
                </div>
                {isAuthenticated && (
                  <Link
                    href="/plans"
                    className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary text-xs font-bold whitespace-nowrap shrink-0 hover:bg-primary/20"
                  >
                    Plans →
                  </Link>
                )}
              </div>

              <ul className="space-y-2.5 text-xs text-muted">
                <li className="flex items-start gap-2">
                  <CreditCard className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-foreground">EMI Plans:</strong> Pick monthly installment, total amount, due day, and paying Bank account. Payments deduct as tracked Expenses.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Coins className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-foreground">Chit Funds (Rotating Savings / Kuri):</strong> Link your Bank (<em>From</em>) + Chit Pool bucket (<em>To</em>). Each monthly payment transfers into your Chit Pool; when won or auctioned, click <strong>Record Payout</strong> to move funds back to your Bank!
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-yellow-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-foreground">Gold Schemes:</strong> Track jeweller installments, record merchant bonus income, and mark final Jewellery purchase or Cash Refund on completion.
                  </span>
                </li>
              </ul>
            </article>

            {/* GUIDE CARD 4: PARTNER PRIVACY & CLEAN DEFAULT VIEWS */}
            <article className="p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs space-y-4 min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 shrink-0">
                    <Users className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-foreground">
                      4. Partner Linking, Privacy &amp; Personal Default Views
                    </h3>
                    <p className="text-xs text-muted">
                      Where: <strong className="text-foreground">Top Navbar → + Partner</strong> (generates invite link &amp; WhatsApp share)
                    </p>
                  </div>
                </div>
                {isAuthenticated && (
                  <Link
                    href="/dashboard"
                    className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary text-xs font-bold whitespace-nowrap shrink-0 hover:bg-primary/20"
                  >
                    Analytics →
                  </Link>
                )}
              </div>

              <div className="space-y-2 text-xs text-muted">
                <div className="p-2.5 rounded-xl bg-background border border-border flex items-start gap-2">
                  <Users className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-foreground">Shared:</strong> Partner sees full account balance and transaction history (ideal for joint household accounts).
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-background border border-border flex items-start gap-2">
                  <Eye className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-foreground">Balance Only:</strong> Partner sees total balance only — all notes, categories, and transactions stay hidden.
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-background border border-border flex items-start gap-2">
                  <Lock className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-foreground">Private:</strong> Invisible to partner everywhere. Transfers involving Private buckets appear masked as &ldquo;Protected Bucket&rdquo;.
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-primary/5 border border-primary/20 flex items-start gap-2">
                  <UserCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-foreground">Zero Clutter Default:</strong> Both <em>Accounts</em> and <em>Transactions</em> default to <strong>My Buckets / My Transactions</strong> — click Partner&apos;s or All whenever you want a combined view!
                  </span>
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* ========================================================
            SECTION 4: GOLDEN RULES & BOTTOM CALL-TO-ACTION
           ======================================================== */}
        <section
          id="golden-rules"
          className="rounded-3xl bg-gradient-to-br from-primary/10 via-card to-card border border-primary/25 p-5 sm:p-8 space-y-6"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary uppercase tracking-wider">
                <HelpCircle className="w-4 h-4" aria-hidden="true" />
                <span>Quick Cheat Sheet</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-foreground">
                3 Quick Rules for 100% Accurate Balances
              </h2>
              <ul className="space-y-2 text-xs sm:text-sm text-muted">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-foreground">Never edit balances manually</strong> — use{' '}
                    <code className="px-1.5 py-0.5 rounded bg-background border border-border text-[11px]">+ Income</code>,{' '}
                    <code className="px-1.5 py-0.5 rounded bg-background border border-border text-[11px]">- Expense</code>, or{' '}
                    <code className="px-1.5 py-0.5 rounded bg-background border border-border text-[11px]">⇄ Transfer</code> so every rupee has a clear history.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-foreground">Lending or Locking Savings? Transfer it!</strong> Moving money from a Bank Account to{' '}
                    <em>Loan Receivable</em> or <em>Fixed Savings</em> should always be a{' '}
                    <strong>Transfer</strong> (with ₹0 opening balance on new loan/reserve buckets).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-foreground">Split Salary Across Multiple Accounts:</strong> Use{' '}
                    <strong>Analytics → Split Salary</strong> on payday to allocate income across Bank, Cash, Fixed Savings &amp; Chit Funds in one click!
                  </span>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-5 p-5 rounded-2xl bg-card border border-border shadow-sm space-y-4">
              <div className="flex items-center gap-2.5">
                <Shield className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-bold text-foreground">
                    {isAuthenticated ? 'Ready to manage your accounts?' : 'Ready to open your family Vault?'}
                  </h3>
                  <p className="text-xs text-muted">
                    {isAuthenticated
                      ? 'Jump right back into your dashboard or accounts anytime.'
                      : 'Sign in using your existing credentials or create a free member account.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {isAuthenticated ? (
                  <>
                    <Link
                      href="/"
                      className="py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-bold text-center flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                    >
                      <span>Open Overview</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/buckets"
                      className="py-2.5 px-4 rounded-xl border border-border hover:bg-muted/15 text-foreground text-xs font-bold text-center flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <span>Manage Accounts</span>
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href="/login"
                      className="py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-bold text-center flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                    >
                      <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Log In</span>
                    </Link>
                    <Link
                      href="/register"
                      className="py-2.5 px-4 rounded-xl border border-border hover:bg-muted/15 text-foreground text-xs font-bold text-center flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      <span>Create Account</span>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
