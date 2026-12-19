'use client';

/**
 * Client Component: /plans
 *
 * Unified EMIs, Debt & Savings Commitments tracker:
 * - Portfolio Summary KPIs (Total Remaining Debt, Monthly EMIs, Savings EMIs, Final Ending Date)
 * - View Switcher: Card View vs Spreadsheet Table View (`PlansSheetTable`)
 * - Ongoing pre-Vault EMI creation, payment recording with shortfall check, payouts & redemptions
 */

import React, { useState, useMemo, useEffect } from 'react';
import { formatINR, PublicPlan, PlanKind, AssistantPlanPrefill } from '@vault/shared';
import { usePlans } from '../../lib/planHooks';
import { useAuthMe, useBuckets } from '../../lib/bucketHooks';
import { AppNavbar } from '../../components/AppNavbar';
import { DashboardAlertsBanner } from '../../components/DashboardAlertsBanner';
import { PlanCard } from '../../components/PlanCard';
import { PlansSheetTable } from '../../components/PlansSheetTable';
import { CreatePlanModal } from '../../components/CreatePlanModal';
import { EditPlanModal } from '../../components/EditPlanModal';
import { PayPlanModal } from '../../components/PayPlanModal';
import { KuriPayoutModal } from '../../components/KuriPayoutModal';
import { RecordBonusModal } from '../../components/RecordBonusModal';
import { RedeemPlanModal } from '../../components/RedeemPlanModal';
import { TransactionModal } from '../../components/TransactionModal';
import {
  Calendar,
  Plus,
  Search,
  LayoutGrid,
  Table2,
  CreditCard,
  PiggyBank,
  Clock,
  Landmark,
} from 'lucide-react';

export default function PlansPage() {
  const { data: authData } = useAuthMe();
  const currentUser = authData?.user;

  const [activeTab, setActiveTab] = useState<'active' | 'completed' | 'all'>('active');
  const [kindFilter, setKindFilter] = useState<'all' | PlanKind>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'sheet'>('cards');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch plans and buckets
  const { data: activePlansData } = usePlans('active');
  const { data: allPlansData, isLoading } = usePlans(
    activeTab === 'all' ? undefined : activeTab
  );
  const plans = useMemo(() => allPlansData?.plans || [], [allPlansData]);
  const activePlans = useMemo(() => activePlansData?.plans || [], [activePlansData]);

  const { data: bucketsData } = useBuckets();
  const buckets = useMemo(() => bucketsData?.buckets || [], [bucketsData]);

  // Active non-EMI debt accounts (`loan_taken` buckets: Credit Cards, Gold Loans, Personal Loans)
  const myDebtBuckets = useMemo(() => {
    return buckets.filter((b) => !b.isArchived && b.type === 'loan_taken' && b.balance > 0);
  }, [buckets]);

  // Summary KPIs across ALL active plans + non-EMI debt buckets
  const summary = useMemo(() => {
    const activeEmis = activePlans.filter((p) => p.kind === 'emi');
    const activeSavings = activePlans.filter((p) => p.kind !== 'emi');

    const emiRemaining = activeEmis.reduce((s, p) => s + p.remainingAmount, 0);
    const nonEmiDebt = myDebtBuckets.reduce((s, b) => s + b.balance, 0);
    const totalRemainingDebt = emiRemaining + nonEmiDebt;

    const monthlyEmiTotal = activeEmis.reduce((s, p) => s + p.monthlyAmount, 0);
    const monthlySavingsTotal = activeSavings.reduce((s, p) => s + p.monthlyAmount, 0);
    const savingsPaidTotal = activeSavings.reduce((s, p) => s + p.paidAmount, 0);

    let maxMonthsLeft = 0;
    let latestEndTime = 0;
    let latestEndFormatted = 'All Clear';

    for (const p of activeEmis) {
      if ((p.remainingInstallments || 0) > maxMonthsLeft) {
        maxMonthsLeft = p.remainingInstallments || 0;
      }
      if (p.estimatedEndDate) {
        const t = new Date(p.estimatedEndDate).getTime();
        if (t > latestEndTime) {
          latestEndTime = t;
        }
      }
    }

    if (latestEndTime > 0) {
      latestEndFormatted = new Date(latestEndTime).toLocaleDateString('en-IN', {
        month: 'short',
        year: 'numeric',
      });
    }

    return {
      totalRemainingDebt,
      emiRemaining,
      nonEmiDebt,
      monthlyEmiTotal,
      activeEmiCount: activeEmis.length,
      monthlySavingsTotal,
      savingsPaidTotal,
      activeSavingsCount: activeSavings.length,
      maxMonthsLeft,
      latestEndFormatted,
    };
  }, [activePlans, myDebtBuckets]);

  // Modal States
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [planPrefill, setPlanPrefill] = useState<AssistantPlanPrefill | null>(null);
  const [editPlan, setEditPlan] = useState<PublicPlan | null>(null);
  const [payPlan, setPayPlan] = useState<PublicPlan | null>(null);
  const [payoutPlan, setPayoutPlan] = useState<PublicPlan | null>(null);
  const [bonusPlan, setBonusPlan] = useState<PublicPlan | null>(null);
  const [redeemPlan, setRedeemPlan] = useState<PublicPlan | null>(null);

  // Transfer modal state (shortfall / debt repayment)
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferPrefill, setTransferPrefill] = useState<{
    toBucketId?: string;
    amount?: number;
  }>({});

  // Consume optional 1-click plan prefill triggered by Vault AI Guide
  useEffect(() => {
    const consumePrefill = () => {
      try {
        const raw = window.sessionStorage.getItem('vault_assistant_plan_prefill');
        if (!raw) return;
        window.sessionStorage.removeItem('vault_assistant_plan_prefill');
        const parsed = JSON.parse(raw) as AssistantPlanPrefill;
        setPlanPrefill(parsed);
        setCreateModalOpen(true);
      } catch {
        // Ignore malformed storage data safely
      }
    };

    consumePrefill();
    window.addEventListener('vault:open-plan-prefill', consumePrefill);
    return () => window.removeEventListener('vault:open-plan-prefill', consumePrefill);
  }, []);

  const filteredPlans = useMemo(() => {
    return plans.filter((p) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.providerName || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.jewellerName || '').toLowerCase().includes(q);
      if (!matchesSearch) return false;

      if (kindFilter === 'all') return true;
      return p.kind === kindFilter;
    });
  }, [plans, searchQuery, kindFilter]);

  const handleOpenTransfer = (data: { toBucketId?: string; amount?: number }) => {
    setTransferPrefill(data);
    setTransferModalOpen(true);
  };

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col antialiased transition-colors duration-200">
      <AppNavbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 py-5 sm:py-8 pb-24 sm:pb-24 space-y-6 min-w-0">
        {/* Live Alerts Banner */}
        <DashboardAlertsBanner
          onOpenTransfer={handleOpenTransfer}
          onOpenPayPlan={(planId) => {
            const found = plans.find((p) => p.id === planId);
            if (found) setPayPlan(found);
          }}
        />

        {/* Header & Status + View Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
              EMIs, Debt &amp; Savings Plans
            </h1>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              See how much debt you have, monthly EMIs, months remaining, and exact ending dates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              <span>Add Plan</span>
            </button>
            {/* View Mode Toggle: Cards vs Sheet Table */}
            <div className="inline-flex items-center p-1 bg-muted/10 rounded-xl border border-border/60">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-card text-primary shadow-xs border border-border/80'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('sheet')}
                className={`inline-flex items-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'sheet'
                    ? 'bg-card text-primary shadow-xs border border-border/80'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sheet View</span>
              </button>
            </div>

            {/* Active / Completed / All Tabs */}
            <div className="inline-flex max-w-full overflow-x-auto no-scrollbar items-center p-1 bg-muted/10 rounded-xl border border-border/60">
              {(
                [
                  { id: 'active', label: 'Active' },
                  { id: 'completed', label: 'Closed' },
                  { id: 'all', label: 'All' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === tab.id
                      ? 'bg-card text-primary shadow-xs border border-border/80'
                      : 'text-muted hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 4 Summary KPI Cards */}
        <section aria-label="EMI and Debt Summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 rounded-2xl bg-card border border-border shadow-2xs space-y-1 min-w-0">
            <div className="flex items-center justify-between text-xs text-muted font-medium">
              <span>Total Remaining Debt</span>
              <CreditCard className="w-4 h-4 text-rose-500 shrink-0" aria-hidden="true" />
            </div>
            <p className="text-xl font-extrabold font-mono text-rose-600 dark:text-rose-400 truncate">
              {formatINR(summary.totalRemainingDebt)}
            </p>
            <p className="text-[11px] text-muted truncate">
              EMIs {formatINR(summary.emiRemaining)} + Cards/Loans {formatINR(summary.nonEmiDebt)}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-card border border-border shadow-2xs space-y-1 min-w-0">
            <div className="flex items-center justify-between text-xs text-muted font-medium">
              <span>Monthly EMI Outflow</span>
              <Calendar className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            </div>
            <p className="text-xl font-extrabold font-mono text-foreground truncate">
              {formatINR(summary.monthlyEmiTotal)}
            </p>
            <p className="text-[11px] text-muted truncate">
              Across {summary.activeEmiCount} active EMI plan{summary.activeEmiCount === 1 ? '' : 's'}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-card border border-border shadow-2xs space-y-1 min-w-0">
            <div className="flex items-center justify-between text-xs text-muted font-medium">
              <span>All EMIs End By</span>
              <Clock className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
            </div>
            <p className="text-xl font-extrabold text-foreground truncate">
              {summary.latestEndFormatted}
            </p>
            <p className="text-[11px] text-muted truncate">
              {summary.maxMonthsLeft > 0
                ? `Up to ${summary.maxMonthsLeft} months remaining`
                : 'No pending monthly EMIs'}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-card border border-border shadow-2xs space-y-1 min-w-0">
            <div className="flex items-center justify-between text-xs text-muted font-medium">
              <span>Savings EMIs Paid</span>
              <Landmark className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
            </div>
            <p className="text-xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400 truncate">
              {formatINR(summary.savingsPaidTotal)}
            </p>
            <p className="text-[11px] text-muted truncate">
              {summary.activeSavingsCount} active • {formatINR(summary.monthlySavingsTotal)}/mo
            </p>
          </div>
        </section>

        {/* Category Filter Pills & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-1.5 max-w-full overflow-x-auto no-scrollbar pb-1 sm:pb-0">
            {(
              [
                { id: 'all', label: 'All Plans', icon: '📋' },
                { id: 'emi', label: 'Loan EMIs', icon: '💳' },
                { id: 'savings_plan', label: 'LIC / RD / Savings', icon: '🏦' },
                { id: 'kuri', label: 'Chit / Kuri', icon: '🪙' },
                { id: 'gold_scheme', label: 'Gold Schemes', icon: '✨' },
              ] as const
            ).map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setKindFilter(k.id)}
                className={`py-1.5 px-3 rounded-full text-xs font-medium transition-colors cursor-pointer border flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  kindFilter === k.id
                    ? 'bg-primary/10 border-primary/30 text-primary font-bold shadow-2xs'
                    : 'border-border bg-card text-muted hover:text-foreground'
                }`}
              >
                <span>{k.icon}</span>
                <span>{k.label}</span>
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search loan, bank, LIC, chit..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-border bg-card text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-primary/30"
            />
          </div>
        </div>

        {/* Plans List or Sheet Table View */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-64 rounded-2xl border border-border bg-card/50 animate-pulse"
              />
            ))}
          </div>
        ) : viewMode === 'sheet' ? (
          <PlansSheetTable
            plans={filteredPlans}
            loanBuckets={myDebtBuckets}
            currentUserId={currentUser?.id}
            onPayClick={(p) => setPayPlan(p)}
            onPayoutClick={(p) => setPayoutPlan(p)}
            onRepayDebtClick={(b) => handleOpenTransfer({ toBucketId: b.id, amount: b.balance })}
          />
        ) : filteredPlans.length === 0 ? (
          <div className="text-center py-16 px-4 rounded-2xl border border-dashed border-border bg-muted/5 space-y-3">
            <div className="inline-flex p-3 rounded-full bg-muted/10 text-muted">
              <PiggyBank className="w-8 h-8" />
            </div>
            <h3 className="text-base font-semibold text-foreground">
              {activeTab === 'completed' ? 'No closed plans yet' : 'No plans found'}
            </h3>
            <p className="text-xs text-muted max-w-sm mx-auto">
              {activeTab === 'completed'
                ? 'Finished EMIs and savings plans appear here automatically.'
                : 'Add ongoing or new loan EMIs, LIC/RD policies, Chit Funds (Kuri), or Gold Schemes to track remaining months and ending dates.'}
            </p>
            {activeTab !== 'completed' && (
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Your First Plan</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredPlans.map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                currentUserId={currentUser?.id}
                onPayClick={(p) => setPayPlan(p)}
                onPayoutClick={(p) => setPayoutPlan(p)}
                onEditClick={(p) => setEditPlan(p)}
                onRecordBonusClick={(p) => setBonusPlan(p)}
                onRedeemClick={(p) => setRedeemPlan(p)}
              />
            ))}
          </div>
        )}
      </main>

      {/* Modals */}
      <CreatePlanModal
        isOpen={createModalOpen}
        onClose={() => {
          setCreateModalOpen(false);
          setPlanPrefill(null);
        }}
        initialPrefill={planPrefill}
      />
      <EditPlanModal plan={editPlan} isOpen={!!editPlan} onClose={() => setEditPlan(null)} />
      <PayPlanModal
        plan={payPlan}
        isOpen={!!payPlan}
        onClose={() => setPayPlan(null)}
        onOpenTransfer={handleOpenTransfer}
      />
      <KuriPayoutModal
        plan={payoutPlan}
        isOpen={!!payoutPlan}
        onClose={() => setPayoutPlan(null)}
      />
      <RecordBonusModal
        plan={bonusPlan}
        isOpen={!!bonusPlan}
        onClose={() => setBonusPlan(null)}
      />
      <RedeemPlanModal
        plan={redeemPlan}
        isOpen={!!redeemPlan}
        onClose={() => setRedeemPlan(null)}
      />
      <TransactionModal
        isOpen={transferModalOpen}
        onClose={() => {
          setTransferModalOpen(false);
          setTransferPrefill({});
        }}
        buckets={buckets}
        initialMode="transfer"
        preselectedBucketId={transferPrefill.toBucketId}
      />
    </div>
  );
}
