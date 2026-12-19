'use client';

/**
 * Client Component: AppNavbar
 *
 * Clean, calm, uncluttered navigation & global quick-entry dock:
 * - Wide screens (lg+): Brand + 4 clear everyday links (`Home`, `Accounts`, `EMIs & Plans`, `History`)
 *   + optional page action + single Profile/More Popover Dropdown (`Analytics`, `Guide`, `Theme`, `Partner`, `Sign Out`).
 * - Global Fixed Bottom Quick-Action Dock (Laptop floating capsule + Mobile 5-slot dock):
 *   Instant 1-click `+ Income`, `- Expense`, and `⇄ Transfer` from ANY page!
 * - Narrow screens (< lg): Overflow-safe top bar + accessible slide-down navigation drawer.
 */

import React, { useState, useEffect, useId, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthMe, useBuckets } from '../lib/bucketHooks';
import { AssistantTransactionPrefill } from '@vault/shared';
import { ThemeToggle } from './ThemeToggle';
import { TransactionModal } from './TransactionModal';
import { VaultAssistantWidget } from './VaultAssistantWidget';
import {
  BarChart3,
  Layers,
  Receipt,
  Calendar,
  Plus,
  Minus,
  ArrowRightLeft,
  Menu,
  X,
  LogOut,
  Users,
  UserCheck,
  Home,
  Split,
  BookOpen,
  ChevronDown,
} from 'lucide-react';

export interface AppNavbarProps {
  onOpenIncome?: () => void;
  onOpenExpense?: () => void;
  onOpenTransfer?: () => void;
  onOpenInvite?: () => void;
  primaryAction?: {
    label: string;
    mobileLabel?: string;
    onClick: () => void;
    icon?: 'plus' | 'split';
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  /** Set true on standalone detail pages or pages that don't need bottom dock */
  hideBottomBar?: boolean;
}

const PRIMARY_NAV_ITEMS = [
  { href: '/', label: 'Home', icon: Home, description: 'Daily balance & recent entries' },
  { href: '/buckets', label: 'Accounts', icon: Layers, description: 'Bank, cash, savings & loans' },
  { href: '/plans', label: 'EMIs & Plans', icon: Calendar, description: 'EMIs, chit funds & savings plans' },
  { href: '/transactions', label: 'History', icon: Receipt, description: 'Search all income & expenses' },
] as const;

const MORE_NAV_ITEMS = [
  { href: '/dashboard', label: 'Reports & Charts', icon: BarChart3, description: 'Monthly trends & net worth' },
  { href: '/guide', label: 'User Guide', icon: BookOpen, description: 'Step-by-step app help' },
] as const;

type FallbackModalMode = 'income' | 'expense' | 'transfer';

export function AppNavbar({
  onOpenIncome,
  onOpenExpense,
  onOpenTransfer,
  onOpenInvite,
  primaryAction,
  secondaryAction,
  hideBottomBar = false,
}: AppNavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: authData } = useAuthMe();
  const user = authData?.user;
  const partner = authData?.partner;

  // Built-in quick transaction modal when parent page doesn't manage its own handlers or opened via AI Guide prefill
  const [assistantTxPrefill, setAssistantTxPrefill] = useState<AssistantTransactionPrefill | null>(null);
  const needsFallbackBuckets = !onOpenIncome || !onOpenExpense || !onOpenTransfer;
  const { data: bucketsData } = useBuckets(false, {
    enabled: needsFallbackBuckets || Boolean(assistantTxPrefill),
  });
  const fallbackBuckets = bucketsData?.buckets || [];
  const [fallbackModalOpen, setFallbackModalOpen] = useState(false);
  const [fallbackMode, setFallbackMode] = useState<FallbackModalMode>('expense');

  const triggerIncome = () => {
    setAssistantTxPrefill(null);
    if (onOpenIncome) {
      onOpenIncome();
    } else {
      setFallbackMode('income');
      setFallbackModalOpen(true);
    }
  };

  const triggerExpense = () => {
    setAssistantTxPrefill(null);
    if (onOpenExpense) {
      onOpenExpense();
    } else {
      setFallbackMode('expense');
      setFallbackModalOpen(true);
    }
  };

  const triggerTransfer = () => {
    setAssistantTxPrefill(null);
    if (onOpenTransfer) {
      onOpenTransfer();
    } else {
      setFallbackMode('transfer');
      setFallbackModalOpen(true);
    }
  };

  // Mobile drawer state (path-scoped so navigation closes drawer cleanly)
  const [menuState, setMenuState] = useState<{ open: boolean; forPath: string }>({
    open: false,
    forPath: pathname,
  });
  const menuOpen = menuState.open && menuState.forPath === pathname;
  const setMenuOpen = (updater: boolean | ((prev: boolean) => boolean)) => {
    setMenuState((prev) => {
      const current = prev.open && prev.forPath === pathname;
      const next = typeof updater === 'function' ? updater(current) : updater;
      return { open: next, forPath: pathname };
    });
  };
  const menuId = useId();
  const accountPopoverId = useId();
  const accountPopoverRef = useRef<HTMLDivElement>(null);
  const [accountExpanded, setAccountExpanded] = useState(false);

  // Sync aria-expanded with native HTML Popover toggle events
  useEffect(() => {
    const el = accountPopoverRef.current;
    if (!el) return;
    const handleToggle = (e: Event) => {
      const toggleEvent = e as ToggleEvent;
      setAccountExpanded(toggleEvent.newState === 'open');
    };
    el.addEventListener('toggle', handleToggle);
    return () => el.removeEventListener('toggle', handleToggle);
  }, []);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuState((prev) => ({ ...prev, open: false }));
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  const closeAccountPopover = () => {
    try {
      accountPopoverRef.current?.hidePopover?.();
    } catch {
      // Ignore if already closed or unsupported
    }
  };

  const isRouteActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    closeAccountPopover();
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } catch {
      router.push('/login');
    }
  };

  const firstName = user?.name?.split(' ')[0] || 'Menu';

  return (
    <>
      <header className="border-b border-border bg-card/90 backdrop-blur-md sticky top-0 z-40 transition-colors">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          {/* Left: Clean Brand & Partner Chip */}
          <div className="flex items-center gap-2.5 min-w-0 shrink">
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

            {partner ? (
              <div
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 min-w-0 max-w-[165px]"
                title={`Linked partner: ${partner.name}`}
              >
                <UserCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{partner.name}</span>
              </div>
            ) : onOpenInvite ? (
              <button
                type="button"
                onClick={onOpenInvite}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-[11px] font-semibold text-amber-700 dark:text-amber-400 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Users className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>+ Partner</span>
              </button>
            ) : null}
          </div>

          {/* Center: 4 Calm Core Links (Desktop / Laptop lg+) */}
          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1.5">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    active
                      ? 'bg-primary/10 text-primary font-bold'
                      : 'text-muted hover:text-foreground hover:bg-muted/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-primary"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: Optional Contextual CTA + Profile & More Dropdown + Mobile Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            {primaryAction && (
              <button
                type="button"
                onClick={primaryAction.onClick}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap min-h-[34px]"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                <span className="hidden sm:inline">{primaryAction.label}</span>
                {primaryAction.mobileLabel && (
                  <span className="sm:hidden">{primaryAction.mobileLabel}</span>
                )}
              </button>
            )}

            {/* Desktop Account / More Popover Dropdown */}
            <div className="hidden lg:block relative">
              <button
                type="button"
                popoverTarget={accountPopoverId}
                aria-expanded={accountExpanded}
                aria-controls={accountPopoverId}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border bg-background/80 hover:bg-muted/10 text-foreground text-xs font-semibold transition-colors cursor-pointer min-h-[36px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="w-5 h-5 rounded-full bg-primary/15 text-primary font-bold flex items-center justify-center text-[11px] shrink-0">
                  {firstName.charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[96px] truncate">{firstName}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-muted transition-transform duration-150 ${
                    accountExpanded ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              <div
                ref={accountPopoverRef}
                id={accountPopoverId}
                popover="auto"
                className="vault-dropdown-panel w-72 p-3 space-y-2.5 z-50"
              >
                {/* User Identity & Partner */}
                {user && (
                  <div className="p-2.5 rounded-xl bg-background/80 border border-border/70 space-y-1.5">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground truncate">{user.name}</p>
                      <p className="text-[11px] text-muted truncate">{user.email}</p>
                    </div>
                    {partner ? (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[10px] font-semibold">
                        <UserCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Household with {partner.name}</span>
                      </div>
                    ) : onOpenInvite ? (
                      <button
                        type="button"
                        onClick={() => {
                          closeAccountPopover();
                          onOpenInvite();
                        }}
                        className="w-full py-1.5 px-2.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-700 dark:text-amber-400 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Invite Partner</span>
                      </button>
                    ) : null}
                  </div>
                )}

                {/* Secondary Navigation Links */}
                <nav aria-label="More pages" className="space-y-1">
                  {MORE_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = isRouteActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={closeAccountPopover}
                        aria-current={active ? 'page' : undefined}
                        className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs transition-colors ${
                          active
                            ? 'bg-primary/10 text-primary font-bold'
                            : 'text-foreground hover:bg-muted/10 font-medium'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <span className="block leading-tight">{item.label}</span>
                          <span className="block text-[10px] text-muted font-normal truncate mt-0.5">
                            {item.description}
                          </span>
                        </div>
                      </Link>
                    );
                  })}

                  {secondaryAction && (
                    <button
                      type="button"
                      onClick={() => {
                        closeAccountPopover();
                        secondaryAction.onClick();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-primary bg-primary/5 hover:bg-primary/10 transition-colors cursor-pointer text-left"
                    >
                      <Split className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{secondaryAction.label}</span>
                    </button>
                  )}
                </nav>

                {/* Theme & Sign Out */}
                <div className="pt-2 border-t border-border flex items-center justify-between gap-2">
                  <ThemeToggle />

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Mobile & Tablet Menu Button (< lg) */}
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls={menuId}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden inline-flex items-center justify-center p-2 rounded-xl border border-border bg-background/80 hover:bg-muted/15 text-foreground transition-colors cursor-pointer min-h-[36px] min-w-[36px]"
            >
              {menuOpen ? (
                <X className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Navigation Drawer Overlay (< lg) */}
        {menuOpen && (
          <>
            <div
              className="fixed inset-0 top-14 sm:top-16 z-40 bg-black/40 backdrop-blur-xs lg:hidden"
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
            />
            <div
              id={menuId}
              role="dialog"
              aria-label="Site navigation"
              className="lg:hidden fixed inset-x-3 sm:left-auto sm:right-6 sm:w-80 top-16 sm:top-[4.5rem] z-50 rounded-2xl bg-card border border-border shadow-2xl p-3 space-y-2.5 max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain animate-in fade-in slide-in-from-top-2 duration-150"
            >
              {/* Signed-in User & Partner Card */}
              {user && (
                <div className="px-3 py-2.5 rounded-xl bg-muted/10 border border-border/60 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground truncate">{user.name}</p>
                    <p className="text-[11px] text-muted truncate">{user.email}</p>
                  </div>
                  {partner ? (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                      With {partner.name}
                    </span>
                  ) : onOpenInvite ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenInvite();
                      }}
                      className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/25 shrink-0 cursor-pointer"
                    >
                      + Partner
                    </button>
                  ) : null}
                </div>
              )}

              {/* Navigation Links */}
              <nav aria-label="Mobile Navigation Menu" className="space-y-1">
                {[...PRIMARY_NAV_ITEMS, ...MORE_NAV_ITEMS].map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs transition-colors min-h-[44px] ${
                        active
                          ? 'bg-primary/12 text-primary font-bold border border-primary/25'
                          : 'text-foreground hover:bg-muted/15 font-medium border border-transparent'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <span className="block leading-tight">{item.label}</span>
                        <span className="block text-[10px] text-muted font-normal truncate mt-0.5">
                          {item.description}
                        </span>
                      </div>
                      {active && (
                        <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                      )}
                    </Link>
                  );
                })}
              </nav>

              {/* Secondary Action + Theme + Sign Out */}
              <div className="pt-2 border-t border-border/70 space-y-2">
                {secondaryAction && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      secondaryAction.onClick();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-primary bg-primary/5 hover:bg-primary/10 transition-colors cursor-pointer min-h-[44px]"
                  >
                    <Split className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{secondaryAction.label}</span>
                  </button>
                )}

                <div className="flex items-center justify-between gap-2 px-1">
                  <ThemeToggle />

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer min-h-[40px]"
                  >
                    <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </header>

      {/* ========================================================
          FIXED BOTTOM QUICK-ENTRY DOCK (BOTH LAPTOP & MOBILE!)
         ======================================================== */}
      {!hideBottomBar && (
        <>
          {/* Tablet / Laptop / Desktop Fixed Bottom-Right Horizontal Icon Dock (sm+) */}
          <div
            role="group"
            aria-label="Quick transaction actions"
            className="hidden sm:flex fixed bottom-5 right-5 z-40 items-center gap-2 p-1.5 rounded-full bg-card/95 backdrop-blur-xl border border-border shadow-xl"
          >
            <button
              type="button"
              onClick={triggerIncome}
              aria-label="Add Income"
              title="Add Income"
              className="w-11 h-11 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shadow-xs transition-all active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              <Plus className="w-5 h-5 stroke-[2.75]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={triggerExpense}
              aria-label="Record Expense"
              title="Record Expense"
              className="w-11 h-11 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-xs transition-all active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
            >
              <Minus className="w-5 h-5 stroke-[2.75]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={triggerTransfer}
              aria-label="Transfer Money"
              title="Transfer Money"
              className="w-11 h-11 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shadow-xs transition-all active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
            >
              <ArrowRightLeft className="w-4.5 h-4.5 stroke-[2.25]" aria-hidden="true" />
            </button>
          </div>

          {/* Mobile 5-Slot Fixed Bottom Dock (sm:hidden) */}
          <nav
            aria-label="Mobile Quick Navigation"
            className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur-xl border-t border-border px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] grid grid-cols-5 items-center gap-0.5 shadow-2xl"
          >
            <Link
              href="/"
              aria-current={pathname === '/' ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold py-1 rounded-xl min-h-[44px] min-w-0 ${
                pathname === '/' ? 'text-primary' : 'text-muted hover:text-foreground'
              }`}
            >
              <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full">Home</span>
            </Link>

            <button
              type="button"
              onClick={triggerIncome}
              className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 py-0.5 active:scale-95 transition-transform cursor-pointer min-h-[44px] min-w-0"
            >
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                <Plus className="w-4 h-4 stroke-[3]" aria-hidden="true" />
              </div>
              <span className="truncate max-w-full">Income</span>
            </button>

            <button
              type="button"
              onClick={triggerExpense}
              className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400 py-0.5 active:scale-95 transition-transform cursor-pointer min-h-[44px] min-w-0"
            >
              <div className="w-8 h-8 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-sm">
                <Minus className="w-4 h-4 stroke-[3]" aria-hidden="true" />
              </div>
              <span className="truncate max-w-full">Expense</span>
            </button>

            <button
              type="button"
              onClick={triggerTransfer}
              className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-400 py-0.5 active:scale-95 transition-transform cursor-pointer min-h-[44px] min-w-0"
            >
              <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-sm">
                <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
              <span className="truncate max-w-full">Transfer</span>
            </button>

            <Link
              href="/plans"
              aria-current={isRouteActive('/plans') ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold py-1 rounded-xl min-h-[44px] min-w-0 ${
                isRouteActive('/plans') ? 'text-primary' : 'text-muted hover:text-foreground'
              }`}
            >
              <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full">EMIs</span>
            </Link>
          </nav>
        </>
      )}

      {/* Vault AI Guide Chatbot (for authenticated household members) */}
      {user && (
        <VaultAssistantWidget
          onOpenTransactionPrefill={(prefill) => {
            setAssistantTxPrefill(prefill);
            setFallbackMode(prefill.txType);
            setFallbackModalOpen(true);
          }}
        />
      )}

      {/* Self-contained Transaction Modal when triggered from other pages or AI Guide prefill */}
      {(needsFallbackBuckets || Boolean(assistantTxPrefill)) && fallbackModalOpen && (
        <TransactionModal
          isOpen={fallbackModalOpen}
          onClose={() => {
            setFallbackModalOpen(false);
            setAssistantTxPrefill(null);
          }}
          buckets={fallbackBuckets}
          initialMode={fallbackMode}
          partnerName={partner?.name}
          initialPrefill={assistantTxPrefill}
        />
      )}
    </>
  );
}
