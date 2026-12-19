'use client';

/**
 * Client Component: CreatePlanModal
 *
 * Modal for creating Debt/EMIs, Recurring Savings Plans (LIC, RD, Daily Deposit),
 * Chit Funds (Kuri), and Jewellery Gold Schemes — including support for
 * already-ongoing commitments (`Already Paid Months / Amount`).
 */

import React, { useState, useMemo } from 'react';
import {
  formatINR,
  createPlanSchema,
  CreatePlanInput,
  PlanKind,
  AssistantPlanPrefill,
  calculateNextDueDate,
  resolvePlanCreationSchedule,
} from '@vault/shared';
import { useCreatePlan } from '../lib/planHooks';
import { useBuckets } from '../lib/bucketHooks';
import {
  X,
  CreditCard,
  PiggyBank,
  Calendar,
  AlertCircle,
  Shield,
  Eye,
  Sparkles,
  Landmark,
  CheckCircle2,
} from 'lucide-react';

interface CreatePlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPrefill?: AssistantPlanPrefill | null;
}

const EMI_CATEGORIES = ['Loan', 'Personal Loan', 'Vehicle Loan', 'Health Insurance', 'Credit Card EMI'];
const SAVINGS_CATEGORIES = ['Insurance (LIC)', 'RD', 'Daily Deposit', 'GDS Policy', 'Fixed Savings'];

export function CreatePlanModal({ isOpen, onClose, initialPrefill }: CreatePlanModalProps) {
  const [kind, setKind] = useState<PlanKind>('emi');
  const [apiError, setApiError] = useState<string | null>(null);

  const { data: bucketsData } = useBuckets();
  const buckets = useMemo(() => bucketsData?.buckets || [], [bucketsData]);
  const createPlanMutation = useCreatePlan();

  // Form State
  const [name, setName] = useState('');
  const [providerName, setProviderName] = useState('');
  const [category, setCategory] = useState('');
  const [note, setNote] = useState('');
  const [jewellerName, setJewellerName] = useState('');
  const [bonusRupees, setBonusRupees] = useState('');
  const [totalRupees, setTotalRupees] = useState('');
  const [monthlyRupees, setMonthlyRupees] = useState('');
  const [totalInstallmentsStr, setTotalInstallmentsStr] = useState('20');
  const [emiMonthsStr, setEmiMonthsStr] = useState('');

  // Ongoing / Pre-Vault state
  const [isOngoing, setIsOngoing] = useState(false);
  const [alreadyPaidMonthsStr, setAlreadyPaidMonthsStr] = useState('');
  const [alreadyPaidRupees, setAlreadyPaidRupees] = useState('');
  const [lastPaidDateStr, setLastPaidDateStr] = useState('');

  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [dueDay, setDueDay] = useState(() => new Date().getDate().toString());
  const [reminderDaysBefore, setReminderDaysBefore] = useState('3');
  const [customPayBucketId, setCustomPayBucketId] = useState<string | null>(null);
  const [customKuriBucketId, setCustomKuriBucketId] = useState<string | null>(null);
  const [customGoldBucketId, setCustomGoldBucketId] = useState<string | null>(null);
  const [customSavingsBucketId, setCustomSavingsBucketId] = useState<string>('');
  const [visibility, setVisibility] = useState<'shared' | 'private'>('shared');
  const [prevOpen, setPrevOpen] = useState(isOpen);

  // Sync form defaults or AI guide prefill whenever modal transitions closed -> open
  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      setApiError(null);
      if (initialPrefill) {
        setKind(initialPrefill.kind);
        setName(initialPrefill.name || '');
        setProviderName(initialPrefill.providerName || '');
        setCategory(initialPrefill.category || '');
        setNote('');
        setJewellerName('');
        setBonusRupees('');
        setTotalRupees(initialPrefill.totalRupees || '');
        setMonthlyRupees(initialPrefill.monthlyRupees || '');
        setEmiMonthsStr(initialPrefill.kind === 'emi' ? initialPrefill.totalInstallments || '' : '');
        setTotalInstallmentsStr(
          initialPrefill.kind !== 'emi' ? initialPrefill.totalInstallments || '20' : '20'
        );
        setIsOngoing(Boolean(initialPrefill.isOngoing || initialPrefill.alreadyPaidRupees || initialPrefill.alreadyPaidMonths));
        setAlreadyPaidRupees(initialPrefill.alreadyPaidRupees || '');
        setAlreadyPaidMonthsStr(initialPrefill.alreadyPaidMonths || '');
        setLastPaidDateStr('');
        setCustomPayBucketId(initialPrefill.payFromBucketId || null);
      } else {
        setKind('emi');
        setName('');
        setProviderName('');
        setCategory('');
        setNote('');
        setJewellerName('');
        setBonusRupees('');
        setTotalRupees('');
        setMonthlyRupees('');
        setTotalInstallmentsStr('20');
        setEmiMonthsStr('');
        setIsOngoing(false);
        setAlreadyPaidMonthsStr('');
        setAlreadyPaidRupees('');
        setLastPaidDateStr('');
        setCustomPayBucketId(null);
      }
    }
  }

  const payingBuckets = useMemo(() => {
    return buckets.filter((b) => !b.isArchived && (b.type === 'bank' || b.type === 'cash'));
  }, [buckets]);

  const kuriBuckets = useMemo(() => {
    return buckets.filter((b) => !b.isArchived && b.type === 'kuri');
  }, [buckets]);

  const goldBuckets = useMemo(() => {
    return buckets.filter((b) => !b.isArchived && b.type === 'gold_scheme');
  }, [buckets]);

  const savingsTargetBuckets = useMemo(() => {
    return buckets.filter(
      (b) => !b.isArchived && (b.type === 'fixed_savings' || b.type === 'kuri' || b.type === 'gold_scheme')
    );
  }, [buckets]);

  const payFromBucketId = customPayBucketId ?? (payingBuckets[0]?.id || '');
  const kuriBucketId = customKuriBucketId ?? (kuriBuckets[0]?.id || '');
  const goldBucketId = customGoldBucketId ?? (goldBuckets[0]?.id || '');

  // Shared single-source-of-truth live Schedule Preview
  const preview = useMemo(() => {
    const monthlyPaise = Math.round((parseFloat(monthlyRupees) || 0) * 100);
    const totalPaiseInput = Math.round((parseFloat(totalRupees) || 0) * 100);
    const dayNum = parseInt(dueDay, 10) || 1;
    const sDate = startDate || new Date().toISOString();

    const parsedAlreadyMonths = isOngoing ? parseInt(alreadyPaidMonthsStr, 10) : undefined;
    const initPaidInst =
      isOngoing && parsedAlreadyMonths !== undefined && !isNaN(parsedAlreadyMonths)
        ? Math.max(0, parsedAlreadyMonths)
        : undefined;
    const parsedAlreadyAmt = isOngoing ? parseFloat(alreadyPaidRupees) : NaN;
    const initPaidAmt =
      isOngoing && !isNaN(parsedAlreadyAmt) && parsedAlreadyAmt >= 0
        ? Math.round(parsedAlreadyAmt * 100)
        : undefined;

    if (monthlyPaise <= 0) return null;

    if (kind === 'emi') {
      if (totalPaiseInput <= 0 || monthlyPaise > totalPaiseInput) return null;
      const customMonths = parseInt(emiMonthsStr, 10);
      const explicitTotalInst = !isNaN(customMonths) && customMonths > 0 ? customMonths : undefined;

      const resolved = resolvePlanCreationSchedule({
        kind: 'emi',
        totalAmount: totalPaiseInput,
        monthlyAmount: monthlyPaise,
        totalInstallments: explicitTotalInst,
        initialPaidInstallments: initPaidInst,
        initialPaidAmount: initPaidAmt,
      });

      const finalDueDate = calculateNextDueDate(
        sDate,
        dayNum,
        Math.max(0, resolved.totalInstallments - 1)
      );
      const nextDue =
        resolved.remainingInstallments > 0
          ? calculateNextDueDate(sDate, dayNum, resolved.paidInstallments)
          : undefined;

      const finishMonthYear = new Date(finalDueDate).toLocaleDateString('en-IN', {
        month: 'short',
        year: 'numeric',
      });
      const nextDueFormatted = nextDue
        ? new Date(nextDue).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
        : 'Already Closed';

      return {
        ...resolved,
        monthlyPaise,
        finishMonthYear,
        nextDueFormatted,
      };
    }

    if (kind === 'savings_plan') {
      const explicitMonths = parseInt(totalInstallmentsStr, 10);
      const validMonths = !isNaN(explicitMonths) && explicitMonths > 0 ? explicitMonths : undefined;
      if (totalPaiseInput <= 0 && !validMonths) return null;
      if (totalPaiseInput > 0 && monthlyPaise > totalPaiseInput) return null;

      const resolved = resolvePlanCreationSchedule({
        kind: 'savings_plan',
        totalAmount: totalPaiseInput > 0 ? totalPaiseInput : undefined,
        monthlyAmount: monthlyPaise,
        totalInstallments: validMonths,
        initialPaidInstallments: initPaidInst,
        initialPaidAmount: initPaidAmt,
      });

      const finalDueDate = calculateNextDueDate(
        sDate,
        dayNum,
        Math.max(0, resolved.totalInstallments - 1)
      );
      const nextDue =
        resolved.remainingInstallments > 0
          ? calculateNextDueDate(sDate, dayNum, resolved.paidInstallments)
          : undefined;

      return {
        ...resolved,
        monthlyPaise,
        finishMonthYear: new Date(finalDueDate).toLocaleDateString('en-IN', {
          month: 'short',
          year: 'numeric',
        }),
        nextDueFormatted: nextDue
          ? new Date(nextDue).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })
          : 'Completed',
      };
    }

    // kuri or gold_scheme
    const installmentsCount = parseInt(totalInstallmentsStr, 10) || 0;
    if (installmentsCount <= 0) return null;
    const resolved = resolvePlanCreationSchedule({
      kind,
      monthlyAmount: monthlyPaise,
      totalInstallments: installmentsCount,
      initialPaidInstallments: initPaidInst,
      initialPaidAmount: initPaidAmt,
    });

    const finalDueDate = calculateNextDueDate(
      sDate,
      dayNum,
      Math.max(0, resolved.totalInstallments - 1)
    );
    const nextDue =
      resolved.remainingInstallments > 0
        ? calculateNextDueDate(sDate, dayNum, resolved.paidInstallments)
        : undefined;

    return {
      ...resolved,
      monthlyPaise,
      finishMonthYear: new Date(finalDueDate).toLocaleDateString('en-IN', {
        month: 'short',
        year: 'numeric',
      }),
      nextDueFormatted: nextDue
        ? new Date(nextDue).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
        : 'Ready for Payout / Redeem',
    };
  }, [
    kind,
    totalRupees,
    monthlyRupees,
    totalInstallmentsStr,
    emiMonthsStr,
    startDate,
    dueDay,
    isOngoing,
    alreadyPaidMonthsStr,
    alreadyPaidRupees,
  ]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    const monthlyPaise = Math.round((parseFloat(monthlyRupees) || 0) * 100);
    const dayNum = parseInt(dueDay, 10);
    const remDays = parseInt(reminderDaysBefore, 10) || 3;

    if (!payFromBucketId) {
      setApiError('Please select a payment source account');
      return;
    }

    const parsedInitMonths = isOngoing ? parseInt(alreadyPaidMonthsStr, 10) : NaN;
    const initialPaidInstallments =
      isOngoing && !isNaN(parsedInitMonths) && parsedInitMonths >= 0
        ? parsedInitMonths
        : undefined;
    const parsedInitAmt = isOngoing ? parseFloat(alreadyPaidRupees) : NaN;
    const initialPaidAmount =
      isOngoing && !isNaN(parsedInitAmt) && parsedInitAmt >= 0
        ? Math.round(parsedInitAmt * 100)
        : undefined;
    const initialLastPaidDate =
      isOngoing && lastPaidDateStr ? new Date(lastPaidDateStr).toISOString() : undefined;

    let payload: CreatePlanInput;

    if (kind === 'emi') {
      const totalPaise = Math.round((parseFloat(totalRupees) || 0) * 100);
      if (totalPaise <= 0) {
        setApiError('Total loan amount must be greater than zero');
        return;
      }
      if (monthlyPaise <= 0) {
        setApiError('Monthly EMI must be greater than zero');
        return;
      }
      if (monthlyPaise > totalPaise) {
        setApiError('Monthly EMI cannot exceed total amount');
        return;
      }
      const parsedEmiMonths = parseInt(emiMonthsStr, 10);

      payload = {
        kind: 'emi',
        name: name.trim(),
        providerName: providerName.trim() || undefined,
        category: category.trim() || undefined,
        note: note.trim() || undefined,
        totalAmount: totalPaise,
        monthlyAmount: monthlyPaise,
        totalInstallments:
          !isNaN(parsedEmiMonths) && parsedEmiMonths > 0 ? parsedEmiMonths : undefined,
        initialPaidInstallments,
        initialPaidAmount,
        initialLastPaidDate,
        startDate: new Date(startDate).toISOString(),
        dueDay: dayNum,
        payFromBucketId,
        reminderDaysBefore: remDays,
        visibility,
      };
    } else if (kind === 'savings_plan') {
      const totalPaise = Math.round((parseFloat(totalRupees) || 0) * 100);
      const installmentsCount = parseInt(totalInstallmentsStr, 10);
      if (monthlyPaise <= 0) {
        setApiError('Monthly contribution must be greater than zero');
        return;
      }
      if (totalPaise <= 0 && (!installmentsCount || installmentsCount < 1)) {
        setApiError('Provide either Target Amount or Total Installments');
        return;
      }

      payload = {
        kind: 'savings_plan',
        name: name.trim(),
        providerName: providerName.trim() || undefined,
        category: category.trim() || undefined,
        note: note.trim() || undefined,
        totalAmount: totalPaise > 0 ? totalPaise : undefined,
        monthlyAmount: monthlyPaise,
        totalInstallments:
          !isNaN(installmentsCount) && installmentsCount > 0 ? installmentsCount : undefined,
        savingsBucketId: customSavingsBucketId || undefined,
        initialPaidInstallments,
        initialPaidAmount,
        initialLastPaidDate,
        startDate: new Date(startDate).toISOString(),
        dueDay: dayNum,
        payFromBucketId,
        reminderDaysBefore: remDays,
        visibility,
      };
    } else if (kind === 'kuri') {
      const installmentsCount = parseInt(totalInstallmentsStr, 10);
      if (monthlyPaise <= 0) {
        setApiError('Monthly installment must be greater than zero');
        return;
      }
      if (!installmentsCount || installmentsCount < 1) {
        setApiError('Total installments must be at least 1');
        return;
      }
      if (!kuriBucketId) {
        setApiError('Please create or select a Chit Fund (Kuri) account first');
        return;
      }
      if (kuriBucketId === payFromBucketId) {
        setApiError('Source account and Chit Fund account must be different');
        return;
      }

      payload = {
        kind: 'kuri',
        name: name.trim(),
        providerName: providerName.trim() || undefined,
        note: note.trim() || undefined,
        monthlyAmount: monthlyPaise,
        totalInstallments: installmentsCount,
        initialPaidInstallments,
        initialPaidAmount,
        initialLastPaidDate,
        startDate: new Date(startDate).toISOString(),
        dueDay: dayNum,
        payFromBucketId,
        kuriBucketId,
        reminderDaysBefore: remDays,
        visibility,
      };
    } else {
      const installmentsCount = parseInt(totalInstallmentsStr, 10);
      const bonusPaise = Math.round((parseFloat(bonusRupees) || 0) * 100);
      if (monthlyPaise <= 0) {
        setApiError('Monthly installment must be greater than zero');
        return;
      }
      if (!installmentsCount || installmentsCount < 1) {
        setApiError('Total installments must be at least 1');
        return;
      }
      if (!goldBucketId) {
        setApiError('Please create or select a Gold Scheme account first');
        return;
      }
      if (goldBucketId === payFromBucketId) {
        setApiError('Source account and Gold Scheme account must be different');
        return;
      }

      payload = {
        kind: 'gold_scheme',
        name: name.trim(),
        note: note.trim() || undefined,
        jewellerName: jewellerName.trim() || undefined,
        monthlyAmount: monthlyPaise,
        totalInstallments: installmentsCount,
        initialPaidInstallments,
        initialPaidAmount,
        initialLastPaidDate,
        bonusAmount: bonusPaise > 0 ? bonusPaise : 0,
        startDate: new Date(startDate).toISOString(),
        dueDay: dayNum,
        payFromBucketId,
        goldBucketId,
        reminderDaysBefore: remDays,
        visibility,
      };
    }

    const validation = createPlanSchema.safeParse(payload);
    if (!validation.success) {
      const firstError = validation.error.errors[0]?.message;
      setApiError(firstError || 'Invalid plan details');
      return;
    }

    createPlanMutation.mutate(payload, {
      onSuccess: () => {
        onClose();
      },
      onError: (err) => {
        setApiError(err.message);
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Create New Plan"
    >
      <div className="bg-card text-foreground rounded-3xl border border-border shadow-2xl max-w-xl w-full my-auto max-h-[92dvh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-2xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
              <Calendar className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-foreground truncate">Add EMI or Savings Plan</h2>
              <p className="text-[11px] text-muted truncate">Loans, Health Insurance, LIC / RD, Chit Funds &amp; Gold</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-foreground p-2 rounded-xl hover:bg-muted/10 transition-colors cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
            {initialPrefill && (
              <div className="flex items-start gap-2 rounded-xl border border-primary/25 bg-primary/5 px-3 py-2.5 text-xs text-foreground">
                <Sparkles className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Pre-filled by Vault AI Guide. Please confirm missing amounts (such as Monthly Amount or Due Day) before saving.
                </span>
              </div>
            )}

            {/* 4 Kind Selector Tabs */}
            <div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-muted/15 rounded-2xl border border-border/60">
                {(
                  [
                    { id: 'emi', label: 'Loan EMI', icon: CreditCard },
                    { id: 'savings_plan', label: 'LIC / RD', icon: Landmark },
                    { id: 'kuri', label: 'Chit / Kuri', icon: PiggyBank },
                    { id: 'gold_scheme', label: 'Gold Plan', icon: Sparkles },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = kind === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setKind(item.id);
                        setApiError(null);
                      }}
                      className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        active
                          ? 'bg-card text-primary shadow-xs border border-border font-bold'
                          : 'text-muted hover:text-foreground'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-muted mt-1.5 px-1">
                {kind === 'emi'
                  ? 'Track loans, health insurance EMIs, or credit card installments — see months left & end date.'
                  : kind === 'savings_plan'
                  ? 'Track recurring savings like LIC policies, Post Office RD, GDS, or daily deposits.'
                  : kind === 'kuri'
                  ? 'Track rotating Chit Fund (Kuri) installments accumulating toward payout.'
                  : 'Track Jewellery gold scheme payments and jeweller maturity bonus.'}
              </p>
            </div>

            {apiError && (
              <div className="p-3 rounded-xl bg-negative/10 border border-negative/20 text-negative text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="font-medium">{apiError}</span>
              </div>
            )}

            {/* Plan Name + Bank / Provider */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  {kind === 'emi'
                    ? 'Loan / Purpose Name'
                    : kind === 'savings_plan'
                    ? 'Savings / Policy Name'
                    : kind === 'kuri'
                    ? 'Chit / Kuri Name'
                    : 'Scheme Name'}{' '}
                  <span className="text-negative">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    kind === 'emi'
                      ? 'e.g. Personal Loan, Star Health'
                      : kind === 'savings_plan'
                      ? 'e.g. LIC Policy, OSCB RD'
                      : kind === 'kuri'
                      ? 'e.g. Monthly Chit Pool'
                      : 'e.g. Gold Harvest Plan'
                  }
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                />
              </div>

              {kind === 'gold_scheme' ? (
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Jeweller / Brand (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Malabar Gold, Tanishq"
                    value={jewellerName}
                    onChange={(e) => setJewellerName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Bank / Institution (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder={
                      kind === 'emi'
                        ? 'e.g. HDB, IDFC, Bima Pay, HDFC'
                        : kind === 'savings_plan'
                        ? 'e.g. LIC, OSCB, Post Office'
                        : 'e.g. KSFE, Local Organizer'
                    }
                    value={providerName}
                    onChange={(e) => setProviderName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              )}
            </div>

            {/* Category Quick Chips for EMI & Savings Plan */}
            {(kind === 'emi' || kind === 'savings_plan') && (
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  Category Type (Optional)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(kind === 'emi' ? EMI_CATEGORIES : SAVINGS_CATEGORIES).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(category === cat ? '' : cat)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                        category === cat
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background border-border text-muted hover:text-foreground'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Amount Inputs */}
            {kind === 'emi' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Total Amount (₹) <span className="text-negative">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    placeholder="e.g. 19242"
                    value={totalRupees}
                    onChange={(e) => setTotalRupees(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Monthly EMI (₹) <span className="text-negative">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    placeholder="e.g. 1603"
                    value={monthlyRupees}
                    onChange={(e) => setMonthlyRupees(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Total Months (Auto)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="360"
                    placeholder="Auto from total"
                    value={emiMonthsStr}
                    onChange={(e) => setEmiMonthsStr(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              </div>
            ) : kind === 'savings_plan' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Target Total (₹) <span className="text-negative">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    placeholder="e.g. 300000"
                    value={totalRupees}
                    onChange={(e) => setTotalRupees(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Monthly Deposit (₹) <span className="text-negative">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    placeholder="e.g. 2500"
                    value={monthlyRupees}
                    onChange={(e) => setMonthlyRupees(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Total Installments
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="360"
                    placeholder="Auto or enter"
                    value={totalInstallmentsStr}
                    onChange={(e) => setTotalInstallmentsStr(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              </div>
            ) : kind === 'kuri' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Monthly Installment (₹) <span className="text-negative">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    placeholder="e.g. 5000"
                    value={monthlyRupees}
                    onChange={(e) => setMonthlyRupees(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Total Months <span className="text-negative">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    required
                    placeholder="e.g. 20"
                    value={totalInstallmentsStr}
                    onChange={(e) => setTotalInstallmentsStr(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Monthly (₹) <span className="text-negative">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    placeholder="e.g. 5000"
                    value={monthlyRupees}
                    onChange={(e) => setMonthlyRupees(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Months <span className="text-negative">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    required
                    placeholder="e.g. 11"
                    value={totalInstallmentsStr}
                    onChange={(e) => setTotalInstallmentsStr(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Bonus Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g. 5000"
                    value={bonusRupees}
                    onChange={(e) => setBonusRupees(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              </div>
            )}

            {/* Already Started / Ongoing Section */}
            <div className="p-3.5 rounded-2xl bg-background/80 border border-border space-y-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
                <div>
                  <span className="text-xs font-bold text-foreground block">
                    Already ongoing? (Started earlier)
                  </span>
                  <span className="text-[11px] text-muted block">
                    Enter months &amp; amount you already paid before today
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isOngoing}
                  onChange={(e) => setIsOngoing(e.target.checked)}
                  className="w-4 h-4 accent-primary cursor-pointer shrink-0"
                />
              </label>

              {isOngoing && (
                <div className="space-y-3 pt-2 border-t border-border/70">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-foreground mb-1">
                        Months Already Paid
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="360"
                        placeholder="e.g. 3"
                        value={alreadyPaidMonthsStr}
                        onChange={(e) => setAlreadyPaidMonthsStr(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-border bg-card text-foreground text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-foreground mb-1">
                        Amount Already Paid (₹)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="e.g. 4800"
                        value={alreadyPaidRupees}
                        onChange={(e) => setAlreadyPaidRupees(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-border bg-card text-foreground text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-foreground mb-1">
                        Last Paid Date
                      </label>
                      <input
                        type="date"
                        value={lastPaidDateStr}
                        onChange={(e) => setLastPaidDateStr(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-border bg-card text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Past payments won&apos;t change your current Bank balance — only future payments will.</span>
                  </p>
                </div>
              )}
            </div>

            {/* Schedule Configuration */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  Start Date <span className="text-negative">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  Due Day (1–31) <span className="text-negative">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  required
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  Alert Reminder
                </label>
                <select
                  value={reminderDaysBefore}
                  onChange={(e) => setReminderDaysBefore(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                >
                  <option value="1">1 day before</option>
                  <option value="3">3 days before</option>
                  <option value="5">5 days before</option>
                  <option value="7">7 days before</option>
                </select>
              </div>
            </div>

            {/* Account Linkages */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  Pay From Account <span className="text-negative">*</span>
                </label>
                <select
                  required
                  value={payFromBucketId}
                  onChange={(e) => setCustomPayBucketId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                >
                  {payingBuckets.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} — {formatINR(b.balance)}
                    </option>
                  ))}
                </select>
              </div>

              {kind === 'kuri' && (
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Chit Pool Account <span className="text-negative">*</span>
                  </label>
                  {kuriBuckets.length === 0 ? (
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-[11px]">
                      Create a Chit Fund (Kuri) account on the Accounts page first.
                    </div>
                  ) : (
                    <select
                      required
                      value={kuriBucketId}
                      onChange={(e) => setCustomKuriBucketId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                    >
                      {kuriBuckets.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} — {formatINR(b.balance)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {kind === 'gold_scheme' && (
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Gold Scheme Account <span className="text-negative">*</span>
                  </label>
                  {goldBuckets.length === 0 ? (
                    <div className="p-2.5 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-700 dark:text-yellow-400 text-[11px]">
                      Create a Gold Scheme account on the Accounts page first.
                    </div>
                  ) : (
                    <select
                      required
                      value={goldBucketId}
                      onChange={(e) => setCustomGoldBucketId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                    >
                      {goldBuckets.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} — {formatINR(b.balance)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {kind === 'savings_plan' && (
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    Deposit Into Account (Optional)
                  </label>
                  <select
                    value={customSavingsBucketId}
                    onChange={(e) => setCustomSavingsBucketId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                  >
                    <option value="">External Policy (LIC / Post Office)</option>
                    {savingsTargetBuckets.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} — {formatINR(b.balance)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Visibility & Note */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  Who can see this?
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibility('shared')}
                    className={`flex-1 py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      visibility === 'shared'
                        ? 'bg-primary/10 border-primary/30 text-primary'
                        : 'border-border text-muted hover:text-foreground'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Shared</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibility('private')}
                    className={`flex-1 py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      visibility === 'private'
                        ? 'bg-primary/10 border-primary/30 text-primary'
                        : 'border-border text-muted hover:text-foreground'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Private</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Policy #8812 or reference"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>

            {/* Live Dynamic Preview Card */}
            {preview && (
              <div className="p-4 rounded-2xl bg-primary/5 border border-primary/20 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-primary" />
                    Schedule Summary
                  </span>
                  <span className="font-mono font-bold text-primary">
                    Remaining: {formatINR(preview.remainingAmount)}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-1">
                  <div>
                    <span className="text-muted block">Months Left</span>
                    <span className="font-bold text-foreground">
                      {preview.remainingInstallments} of {preview.totalInstallments}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted block">Monthly</span>
                    <span className="font-mono font-semibold text-foreground">
                      {formatINR(preview.monthlyPaise)}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted block">Next Due</span>
                    <span className="font-semibold text-foreground">{preview.nextDueFormatted}</span>
                  </div>
                  <div>
                    <span className="text-muted block">Ends By</span>
                    <span className="font-bold text-primary">{preview.finishMonthYear}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Fixed Actions Footer */}
          <div className="flex items-center gap-3 px-5 sm:px-6 py-4 border-t border-border bg-card shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold text-muted hover:text-foreground hover:bg-muted/10 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createPlanMutation.isPending}
              className="flex-2 py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-bold transition-all shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {createPlanMutation.isPending ? 'Saving Plan...' : 'Save Plan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
