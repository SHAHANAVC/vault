'use client';

/**
 * Client Component: PlansSheetTable
 *
 * Spreadsheet-style container-responsive overview matching the household Debt,
 * Loan EMI, and Savings EMI tables:
 * - Unified Debt & EMIs table (active EMIs + non-EMI Credit Cards / Loans Taken)
 * - Savings Plans, Chit Funds (Kuri) & Gold Schemes table
 * - Columns: Bank/Source, Purpose, Type, Total, Paid, Remaining, Monthly, Started, Ending, Last Payment, Months Left, Action
 * - Automatic Totals footer row + green Closed highlight when remaining balance reaches ₹0.
 */

import React, { useId } from 'react';
import Link from 'next/link';
import { formatINR, PublicPlan, PublicBucket } from '@vault/shared';
import { CreditCard, ArrowRightLeft } from 'lucide-react';

interface PlansSheetTableProps {
  plans: PublicPlan[];
  loanBuckets: PublicBucket[];
  currentUserId?: string;
  onPayClick: (plan: PublicPlan) => void;
  onPayoutClick: (plan: PublicPlan) => void;
  onRepayDebtClick?: (bucket: PublicBucket) => void;
}

function formatShortDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatEndMonth(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });
}

export function PlansSheetTable({
  plans,
  loanBuckets,
  currentUserId,
  onPayClick,
  onPayoutClick,
  onRepayDebtClick,
}: PlansSheetTableProps) {
  const debtCaptionId = useId();
  const savingsCaptionId = useId();

  const emiPlans = plans.filter((p) => p.kind === 'emi');
  const savingsPlans = plans.filter((p) => p.kind !== 'emi');

  const debtTotals = {
    total:
      emiPlans.reduce((s, p) => s + p.totalAmount, 0) +
      loanBuckets.reduce((s, b) => s + b.balance, 0),
    paid: emiPlans.reduce((s, p) => s + p.paidAmount, 0),
    remaining:
      emiPlans.reduce((s, p) => s + p.remainingAmount, 0) +
      loanBuckets.reduce((s, b) => s + b.balance, 0),
    monthly: emiPlans
      .filter((p) => p.status === 'active')
      .reduce((s, p) => s + p.monthlyAmount, 0),
  };

  const savingsTotals = {
    total: savingsPlans.reduce((s, p) => s + p.totalAmount, 0),
    paid: savingsPlans.reduce((s, p) => s + p.paidAmount, 0),
    remaining: savingsPlans.reduce((s, p) => s + p.remainingAmount, 0),
    monthly: savingsPlans
      .filter((p) => p.status === 'active')
      .reduce((s, p) => s + p.monthlyAmount, 0),
  };

  return (
    <div className="space-y-6">
      {/* TABLE 1: DEBT & LOAN EMIs */}
      <div className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-border bg-muted/5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id={debtCaptionId} className="text-sm font-bold text-foreground">
              Loans, Credit Cards &amp; Monthly EMIs
            </h2>
            <p className="text-[11px] text-muted">
              Shows how much you owe, total paid, remaining balance, months left, and exact ending date
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-rose-600 dark:text-rose-400">
            Remaining Debt: {formatINR(debtTotals.remaining)}
          </span>
        </div>

        {emiPlans.length === 0 && loanBuckets.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted">
            No loan EMIs or credit card debts added yet.
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby={debtCaptionId}
            className="vault-table-wrapper text-xs"
          >
            <table className="vault-sheet-table text-left">
              <caption className="sr-only">Loans, Credit Cards and Monthly EMIs</caption>
              <thead>
                <tr className="border-b border-border text-[11px] font-bold uppercase tracking-wider text-muted bg-card">
                  <th scope="col" className="py-3 px-3.5 whitespace-nowrap">Purpose / Name</th>
                  <th scope="col" className="py-3 px-3 whitespace-nowrap">Bank / Source</th>
                  <th scope="col" className="py-3 px-3 whitespace-nowrap">Type</th>
                  <th scope="col" className="py-3 px-3 text-right whitespace-nowrap">Total</th>
                  <th scope="col" className="py-3 px-3 text-right whitespace-nowrap">Paid</th>
                  <th scope="col" className="py-3 px-3 text-right whitespace-nowrap">Remaining</th>
                  <th scope="col" className="py-3 px-3 text-right whitespace-nowrap">Monthly EMI</th>
                  <th scope="col" className="py-3 px-3 whitespace-nowrap">Started</th>
                  <th scope="col" className="py-3 px-3 whitespace-nowrap">Ends</th>
                  <th scope="col" className="py-3 px-3 whitespace-nowrap">Last Paid</th>
                  <th scope="col" className="py-3 px-3 text-center whitespace-nowrap">Months Left</th>
                  <th scope="col" className="py-3 px-3.5 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {emiPlans.map((plan) => {
                  const isClosed = plan.status === 'completed' || plan.remainingAmount === 0;
                  const isOwner = !currentUserId || plan.ownerId === currentUserId;
                  return (
                    <tr
                      key={plan.id}
                      className={`transition-colors ${
                        isClosed
                          ? 'bg-emerald-500/8 hover:bg-emerald-500/12'
                          : 'hover:bg-muted/5'
                      }`}
                    >
                      <th
                        scope="row"
                        className={`py-2.5 px-3.5 font-bold whitespace-nowrap ${
                          isClosed ? 'bg-emerald-500/8 text-emerald-700 dark:text-emerald-400' : 'bg-card text-foreground'
                        }`}
                      >
                        <Link href={`/plans/${plan.id}`} className="hover:text-primary hover:underline">
                          {plan.name}
                        </Link>
                      </th>
                      <td data-label="Bank / Source" className="py-2.5 px-3 text-muted whitespace-nowrap">
                        {plan.providerName || plan.payFromBucketName || '—'}
                      </td>
                      <td data-label="Type" className="py-2.5 px-3 text-muted whitespace-nowrap">
                        {plan.category || 'Loan EMI'}
                      </td>
                      <td data-label="Total" className="py-2.5 px-3 text-right font-mono font-semibold whitespace-nowrap">
                        {formatINR(plan.totalAmount)}
                      </td>
                      <td data-label="Paid" className="py-2.5 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {formatINR(plan.paidAmount)}
                      </td>
                      <td data-label="Remaining" className="py-2.5 px-3 text-right font-mono font-bold text-foreground whitespace-nowrap">
                        {formatINR(plan.remainingAmount)}
                      </td>
                      <td data-label="Monthly EMI" className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                        {formatINR(plan.monthlyAmount)}
                      </td>
                      <td data-label="Started" className="py-2.5 px-3 text-muted whitespace-nowrap">
                        {formatShortDate(plan.startDate)}
                      </td>
                      <td data-label="Ends" className="py-2.5 px-3 font-medium whitespace-nowrap">
                        {formatEndMonth(plan.estimatedEndDate)}
                      </td>
                      <td data-label="Last Paid" className="py-2.5 px-3 text-muted whitespace-nowrap">
                        {formatShortDate(plan.lastPaidDate)}
                      </td>
                      <td data-label="Months Left" className="py-2.5 px-3 text-center whitespace-nowrap">
                        {isClosed ? (
                          <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold text-[10px]">
                            CLOSED
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold text-[11px] font-mono">
                            {plan.remainingInstallments}
                          </span>
                        )}
                      </td>
                      <td data-label="Action" className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        {!isClosed && isOwner ? (
                          <button
                            type="button"
                            onClick={() => onPayClick(plan)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[11px] font-bold cursor-pointer"
                          >
                            <CreditCard className="w-3 h-3" aria-hidden="true" />
                            <span>Pay</span>
                          </button>
                        ) : (
                          <Link
                            href={`/plans/${plan.id}`}
                            className="text-[11px] font-semibold text-primary hover:underline"
                          >
                            Details
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {/* Non-EMI Debts from Accounts (`loan_taken` buckets: Credit Cards, Gold Loan, Personal Debts) */}
                {loanBuckets.map((bucket) => (
                  <tr key={`debt-${bucket.id}`} className="hover:bg-muted/5 transition-colors">
                    <th scope="row" className="py-2.5 px-3.5 font-bold whitespace-nowrap bg-card text-foreground">
                      <Link href="/buckets" className="hover:text-primary hover:underline">
                        {bucket.name}
                      </Link>
                    </th>
                    <td data-label="Bank / Source" className="py-2.5 px-3 text-muted whitespace-nowrap">
                      Account Balance
                    </td>
                    <td data-label="Type" className="py-2.5 px-3 text-muted whitespace-nowrap">
                      {bucket.description || 'Loan / Credit Card'}
                    </td>
                    <td data-label="Total" className="py-2.5 px-3 text-right font-mono font-semibold whitespace-nowrap">
                      {formatINR(bucket.balance)}
                    </td>
                    <td data-label="Paid" className="py-2.5 px-3 text-right font-mono text-muted whitespace-nowrap">
                      —
                    </td>
                    <td data-label="Remaining" className="py-2.5 px-3 text-right font-mono font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                      {formatINR(bucket.balance)}
                    </td>
                    <td data-label="Monthly EMI" className="py-2.5 px-3 text-right text-muted whitespace-nowrap">
                      Flexible
                    </td>
                    <td data-label="Started" className="py-2.5 px-3 text-muted whitespace-nowrap">—</td>
                    <td data-label="Ends" className="py-2.5 px-3 text-muted whitespace-nowrap">—</td>
                    <td data-label="Last Paid" className="py-2.5 px-3 text-muted whitespace-nowrap">—</td>
                    <td data-label="Months Left" className="py-2.5 px-3 text-center text-muted whitespace-nowrap">—</td>
                    <td data-label="Action" className="py-2.5 px-3.5 text-right whitespace-nowrap">
                      {onRepayDebtClick && bucket.isOwner ? (
                        <button
                          type="button"
                          onClick={() => onRepayDebtClick(bucket)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border hover:bg-muted/10 text-foreground text-[11px] font-semibold cursor-pointer"
                        >
                          <ArrowRightLeft className="w-3 h-3 text-primary" aria-hidden="true" />
                          <span>Repay</span>
                        </button>
                      ) : (
                        <Link href="/buckets" className="text-[11px] font-semibold text-primary hover:underline">
                          Accounts
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border bg-muted/10 font-bold text-foreground">
                  <th scope="row" className="py-3 px-3.5 bg-muted/10 whitespace-nowrap">
                    Total Debt
                  </th>
                  <td data-label="Bank / Source" className="py-3 px-3 text-muted">—</td>
                  <td data-label="Type" className="py-3 px-3 text-muted">
                    {emiPlans.length + loanBuckets.length} items
                  </td>
                  <td data-label="Total" className="py-3 px-3 text-right font-mono whitespace-nowrap">
                    {formatINR(debtTotals.total)}
                  </td>
                  <td data-label="Paid" className="py-3 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                    {formatINR(debtTotals.paid)}
                  </td>
                  <td data-label="Remaining" className="py-3 px-3 text-right font-mono text-rose-600 dark:text-rose-400 whitespace-nowrap">
                    {formatINR(debtTotals.remaining)}
                  </td>
                  <td data-label="Monthly EMI" className="py-3 px-3 text-right font-mono text-primary whitespace-nowrap">
                    {formatINR(debtTotals.monthly)}/mo
                  </td>
                  <td colSpan={5} className="py-3 px-3" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* TABLE 2: SAVINGS EMIs, CHIT FUNDS (KURI) & GOLD SCHEMES */}
      <div className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-border bg-muted/5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id={savingsCaptionId} className="text-sm font-bold text-foreground">
              Savings Plans, LIC / RD, Chit Funds &amp; Gold Schemes
            </h2>
            <p className="text-[11px] text-muted">
              Long-term wealth and recurring savings commitments
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
            Paid So Far: {formatINR(savingsTotals.paid)}
          </span>
        </div>

        {savingsPlans.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted">
            No LIC / RD, Chit Funds (Kuri), or Gold Schemes added yet.
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby={savingsCaptionId}
            className="vault-table-wrapper text-xs"
          >
            <table className="vault-sheet-table text-left">
              <caption className="sr-only">Savings Plans, Chit Funds and Gold Schemes</caption>
              <thead>
                <tr className="border-b border-border text-[11px] font-bold uppercase tracking-wider text-muted bg-card">
                  <th scope="col" className="py-3 px-3.5 whitespace-nowrap">Plan Name</th>
                  <th scope="col" className="py-3 px-3 whitespace-nowrap">Institution</th>
                  <th scope="col" className="py-3 px-3 whitespace-nowrap">Category</th>
                  <th scope="col" className="py-3 px-3 text-right whitespace-nowrap">Target Total</th>
                  <th scope="col" className="py-3 px-3 text-right whitespace-nowrap">Paid Amount</th>
                  <th scope="col" className="py-3 px-3 text-right whitespace-nowrap">Remaining</th>
                  <th scope="col" className="py-3 px-3 text-right whitespace-nowrap">Monthly</th>
                  <th scope="col" className="py-3 px-3 whitespace-nowrap">Ends</th>
                  <th scope="col" className="py-3 px-3 text-center whitespace-nowrap">Months Left</th>
                  <th scope="col" className="py-3 px-3.5 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {savingsPlans.map((plan) => {
                  const isClosed = plan.status === 'completed' || plan.remainingAmount === 0;
                  const isOwner = !currentUserId || plan.ownerId === currentUserId;
                  const kindText =
                    plan.kind === 'kuri'
                      ? 'Chit / Kuri'
                      : plan.kind === 'gold_scheme'
                      ? 'Gold Scheme'
                      : plan.category || 'Savings Plan';

                  return (
                    <tr
                      key={plan.id}
                      className={`transition-colors ${
                        isClosed
                          ? 'bg-emerald-500/8 hover:bg-emerald-500/12'
                          : 'hover:bg-muted/5'
                      }`}
                    >
                      <th
                        scope="row"
                        className={`py-2.5 px-3.5 font-bold whitespace-nowrap ${
                          isClosed ? 'bg-emerald-500/8 text-emerald-700 dark:text-emerald-400' : 'bg-card text-foreground'
                        }`}
                      >
                        <Link href={`/plans/${plan.id}`} className="hover:text-primary hover:underline">
                          {plan.name}
                        </Link>
                      </th>
                      <td data-label="Institution" className="py-2.5 px-3 text-muted whitespace-nowrap">
                        {plan.providerName || plan.jewellerName || '—'}
                      </td>
                      <td data-label="Category" className="py-2.5 px-3 text-muted whitespace-nowrap">
                        {kindText}
                      </td>
                      <td data-label="Target Total" className="py-2.5 px-3 text-right font-mono font-semibold whitespace-nowrap">
                        {formatINR(plan.totalAmount)}
                      </td>
                      <td data-label="Paid Amount" className="py-2.5 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400 font-bold whitespace-nowrap">
                        {formatINR(plan.paidAmount)}
                      </td>
                      <td data-label="Remaining" className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                        {formatINR(plan.remainingAmount)}
                      </td>
                      <td data-label="Monthly" className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                        {formatINR(plan.monthlyAmount)}
                      </td>
                      <td data-label="Ends" className="py-2.5 px-3 font-medium whitespace-nowrap">
                        {formatEndMonth(plan.estimatedEndDate)}
                      </td>
                      <td data-label="Months Left" className="py-2.5 px-3 text-center whitespace-nowrap">
                        {isClosed ? (
                          <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold text-[10px]">
                            DONE
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold text-[11px] font-mono">
                            {plan.remainingInstallments}
                          </span>
                        )}
                      </td>
                      <td data-label="Action" className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        {!isClosed && isOwner ? (
                          plan.kind === 'kuri' &&
                          plan.paidInstallments >= plan.totalInstallments &&
                          !plan.payoutRecorded ? (
                            <button
                              type="button"
                              onClick={() => onPayoutClick(plan)}
                              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Payout
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onPayClick(plan)}
                              className="px-2.5 py-1 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[11px] font-bold cursor-pointer"
                            >
                              Pay
                            </button>
                          )
                        ) : (
                          <Link
                            href={`/plans/${plan.id}`}
                            className="text-[11px] font-semibold text-primary hover:underline"
                          >
                            Details
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border bg-muted/10 font-bold text-foreground">
                  <th scope="row" className="py-3 px-3.5 bg-muted/10 whitespace-nowrap">
                    Total Savings
                  </th>
                  <td data-label="Institution" className="py-3 px-3 text-muted">—</td>
                  <td data-label="Category" className="py-3 px-3 text-muted">{savingsPlans.length} plans</td>
                  <td data-label="Target Total" className="py-3 px-3 text-right font-mono whitespace-nowrap">
                    {formatINR(savingsTotals.total)}
                  </td>
                  <td data-label="Paid Amount" className="py-3 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                    {formatINR(savingsTotals.paid)}
                  </td>
                  <td data-label="Remaining" className="py-3 px-3 text-right font-mono whitespace-nowrap">
                    {formatINR(savingsTotals.remaining)}
                  </td>
                  <td data-label="Monthly" className="py-3 px-3 text-right font-mono text-primary whitespace-nowrap">
                    {formatINR(savingsTotals.monthly)}/mo
                  </td>
                  <td colSpan={3} className="py-3 px-3" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

