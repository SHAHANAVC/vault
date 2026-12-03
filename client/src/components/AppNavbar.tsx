'use client';

/**
 * Client Component: AppNavbar
 *
 * Unified responsive site navigation header + mobile quick-action bottom dock:
 * - Wide screens (lg+): Brand + inline navigation links (with non-color active indicator
 *   and `aria-current="page"`), contextual quick actions, ThemeToggle, and Sign Out.
 * - Mobile / tablet (< lg): Overflow-safe top bar (`320px` compatible) + accessible
 *   slide-down navigation drawer with Esc & backdrop dismiss, plus a fixed 5-slot
 *   mobile bottom navigation bar respecting `env(safe-area-inset-bottom)`.
 */

import React, { useState, useEffect, useId } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthMe } from '../lib/bucketHooks';
import { ThemeToggle } from './ThemeToggle';
import {
  Wallet,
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

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: Home, description: 'Daily cash flow & balances' },
  { href: '/dashboard', label: 'Analytics', icon: BarChart3, description: 'Charts, trends & net worth' },
  { href: '/buckets', label: 'Accounts', icon: Layers, description: 'Cash, bank, kuri & loans' },
  { href: '/transactions', label: 'Transactions', icon: Receipt, description: 'Full searchable ledger' },
  { href: '/plans', label: 'Plans', icon: Calendar, description: 'EMIs, kuri & gold schemes' },
  { href: '/guide', label: 'Guide', icon: BookOpen, description: 'How to use Vault step-by-step' },
] as const;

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

  // Close menu on Escape key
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

  const isRouteActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } catch {
      router.push('/login');
    }
  };

  const hasQuickTxActions = Boolean(onOpenIncome && onOpenExpense && onOpenTransfer);

  return (
    <>
      <header className="border-b border-border bg-card/90 backdrop-blur-md sticky top-0 z-40 transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3 min-w-0">
          {/* Left: Brand & Partner Indicator */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink">
            <Link
              href="/"
              className="flex items-center gap-2 shrink-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-primary/10 border border-primary/25 text-primary font-bold flex items-center justify-center text-sm sm:text-base shadow-xs">
                V
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm sm:text-base font-bold tracking-tight text-foreground">
                  Vault
                </span>
                <span className="hidden 2xl:inline-flex text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold">
                  Family
                </span>
              </div>
            </Link>

            {partner ? (
              <div
                className="flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 min-w-0 max-w-[110px] sm:max-w-[165px]"
                title={`Linked partner: ${partner.name}`}
              >
                <UserCheck className="w-3 h-3 shrink-0" />
                <span className="truncate">{partner.name}</span>
              </div>
            ) : onOpenInvite ? (
              <button
                type="button"
                onClick={onOpenInvite}
                className="flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-[11px] font-semibold text-amber-700 dark:text-amber-400 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Users className="w-3 h-3 shrink-0" />
                <span>+ Partner</span>
              </button>
            ) : null}
          </div>

          {/* Center: Inline Primary Navigation on Laptop (lg+) */}
          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex items-center gap-1.5 px-2 xl:px-3 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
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

          {/* Right: Quick Actions + Theme + Mobile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Desktop / Tablet Quick Income/Expense/Transfer Buttons */}
            {hasQuickTxActions && (
              <div className="hidden sm:flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenIncome}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                  title="Add Income received"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                  <span>Income</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenExpense}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                  title="Record an Expense"
                >
                  <Minus className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                  <span>Expense</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenTransfer}
                  className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                  title="Transfer between accounts"
                  aria-label="Transfer between accounts"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="lg:hidden xl:inline">Transfer</span>
                </button>
              </div>
            )}

            {/* Page-specific Secondary & Primary Action Buttons */}
            {secondaryAction && (
              <button
                type="button"
                onClick={secondaryAction.onClick}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-primary/25 bg-primary/5 text-primary text-xs font-semibold hover:bg-primary/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Split className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{secondaryAction.label}</span>
              </button>
            )}

            {primaryAction && (
              <button
                type="button"
                onClick={primaryAction.onClick}
                className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap min-h-[34px]"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                <span className="hidden sm:inline">{primaryAction.label}</span>
                {primaryAction.mobileLabel && (
                  <span className="sm:hidden">{primaryAction.mobileLabel}</span>
                )}
              </button>
            )}

            <ThemeToggle />

            {/* Desktop Sign Out */}
            <button
              type="button"
              onClick={handleLogout}
              className="hidden lg:inline-flex p-2 rounded-xl text-muted hover:text-foreground hover:bg-muted/15 transition-colors cursor-pointer"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>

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
              className="lg:hidden fixed inset-x-3 sm:left-auto sm:right-6 sm:w-80 top-16 sm:top-[4.5rem] z-50 rounded-2xl bg-card border border-border shadow-2xl p-3 space-y-2 max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain animate-in fade-in slide-in-from-top-2 duration-150"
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
                      + Connect Partner
                    </button>
                  ) : null}
                </div>
              )}

              {/* Navigation Links */}
              <nav aria-label="Mobile Navigation Menu" className="space-y-1">
                {NAV_ITEMS.map((item) => {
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

              {/* Optional Secondary Action + Sign Out */}
              <div className="pt-2 border-t border-border/70 space-y-1">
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

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer min-h-[44px]"
                >
                  <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </>
        )}
      </header>

      {/* Mobile Bottom Navigation Dock (sm:hidden) */}
      {!hideBottomBar && (
        <nav
          aria-label="Mobile Quick Navigation"
          className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur-xl border-t border-border px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] grid grid-cols-5 items-center gap-0.5 shadow-2xl"
        >
          {hasQuickTxActions ? (
            <>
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
                onClick={onOpenIncome}
                className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 py-0.5 active:scale-95 transition-transform cursor-pointer min-h-[44px] min-w-0"
              >
                <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                  <Plus className="w-4 h-4 stroke-[3]" aria-hidden="true" />
                </div>
                <span className="truncate max-w-full">Income</span>
              </button>

              <button
                type="button"
                onClick={onOpenExpense}
                className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400 py-0.5 active:scale-95 transition-transform cursor-pointer min-h-[44px] min-w-0"
              >
                <div className="w-8 h-8 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-sm">
                  <Minus className="w-4 h-4 stroke-[3]" aria-hidden="true" />
                </div>
                <span className="truncate max-w-full">Expense</span>
              </button>

              <button
                type="button"
                onClick={onOpenTransfer}
                className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-400 py-0.5 active:scale-95 transition-transform cursor-pointer min-h-[44px] min-w-0"
              >
                <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-sm">
                  <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
                <span className="truncate max-w-full">Transfer</span>
              </button>

              <Link
                href="/buckets"
                aria-current={isRouteActive('/buckets') ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold py-1 rounded-xl min-h-[44px] min-w-0 ${
                  isRouteActive('/buckets') ? 'text-primary' : 'text-muted hover:text-foreground'
                }`}
              >
                <Wallet className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-full">Accounts</span>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/"
                aria-current={pathname === '/' ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold py-1 rounded-xl min-h-[44px] min-w-0 ${
                  pathname === '/' ? 'text-primary' : 'text-muted hover:text-foreground'
                }`}
              >
                <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-full">Overview</span>
              </Link>

              <Link
                href="/buckets"
                aria-current={isRouteActive('/buckets') ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold py-1 rounded-xl min-h-[44px] min-w-0 ${
                  isRouteActive('/buckets') ? 'text-primary' : 'text-muted hover:text-foreground'
                }`}
              >
                <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-full">Accounts</span>
              </Link>

              {primaryAction ? (
                <button
                  type="button"
                  onClick={primaryAction.onClick}
                  className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-primary py-0.5 active:scale-95 transition-transform cursor-pointer min-h-[44px] min-w-0"
                >
                  <div className="w-9 h-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-md">
                    <Plus className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
                  </div>
                  <span className="truncate max-w-full">
                    {primaryAction.mobileLabel || 'Add'}
                  </span>
                </button>
              ) : (
                <Link
                  href="/dashboard"
                  aria-current={isRouteActive('/dashboard') ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold py-1 rounded-xl min-h-[44px] min-w-0 ${
                    isRouteActive('/dashboard') ? 'text-primary' : 'text-muted hover:text-foreground'
                  }`}
                >
                  <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate max-w-full">Analytics</span>
                </Link>
              )}

              <Link
                href="/transactions"
                aria-current={isRouteActive('/transactions') ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold py-1 rounded-xl min-h-[44px] min-w-0 ${
                  isRouteActive('/transactions') ? 'text-primary' : 'text-muted hover:text-foreground'
                }`}
              >
                <Receipt className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-full">Ledger</span>
              </Link>

              <Link
                href="/plans"
                aria-current={isRouteActive('/plans') ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold py-1 rounded-xl min-h-[44px] min-w-0 ${
                  isRouteActive('/plans') ? 'text-primary' : 'text-muted hover:text-foreground'
                }`}
              >
                <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-full">Plans</span>
              </Link>
            </>
          )}
        </nav>
      )}
    </>
  );
}
