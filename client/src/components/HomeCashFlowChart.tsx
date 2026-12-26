'use client';

/**
 * Client Component: HomeCashFlowChart
 *
 * Compact, theme-aware 6-month Income vs Expense & Net Savings graph
 * rendered in the Home Bento workspace alongside Recent Activity.
 */

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { formatINR } from '@vault/shared';
import { useTrendReport } from '../lib/transactionHooks';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
} from 'recharts';
import { TrendingUp, BarChart3 } from 'lucide-react';

type ChartMode = 'bars' | 'net';

interface TrendPoint {
  monthLabel: string;
  incomeRupees: number;
  expenseRupees: number;
  netRupees: number;
}

function formatAxisRupees(value: number): string {
  const abs = Math.abs(value);
  const prefix = value < 0 ? '-' : '';
  if (abs >= 100_000) {
    return `${prefix}₹${(abs / 100_000).toFixed(1)}L`;
  }
  if (abs >= 1_000) {
    return `${prefix}₹${Math.round(abs / 1_000)}k`;
  }
  return `${prefix}₹${abs}`;
}

export function HomeCashFlowChart() {
  const [chartMode, setChartMode] = useState<ChartMode>('bars');
  const { data: trendData, isLoading } = useTrendReport(6);

  const chartSeries = useMemo<TrendPoint[]>(() => {
    if (!trendData?.items) return [];
    return trendData.items.map((item) => {
      const [yearStr, monthStr] = item.month.split('-');
      const year = parseInt(yearStr || '2026', 10);
      const month = parseInt(monthStr || '1', 10) - 1;
      const monthLabel = new Date(year, month, 1).toLocaleDateString('en-IN', {
        month: 'short',
      });
      return {
        monthLabel,
        incomeRupees: Math.round(item.income / 100),
        expenseRupees: Math.round(item.expense / 100),
        netRupees: Math.round(item.netSavings / 100),
      };
    });
  }, [trendData]);

  const hasActivity = useMemo(
    () => chartSeries.some((pt) => pt.incomeRupees > 0 || pt.expenseRupees > 0),
    [chartSeries]
  );

  return (
    <section
      aria-label="6-Month Cash Flow Graph"
      className="bg-card border border-border rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3.5 min-w-0"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            <span>Cash Flow Trend</span>
          </h2>
          <p className="text-[11px] text-muted mt-0.5">
            Income vs Expenses over the last 6 months (excluding internal transfers)
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <div className="inline-flex items-center p-0.5 rounded-xl bg-background border border-border">
            <button
              type="button"
              onClick={() => setChartMode('bars')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                chartMode === 'bars'
                  ? 'bg-primary text-white shadow-2xs'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              In / Out
            </button>
            <button
              type="button"
              onClick={() => setChartMode('net')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                chartMode === 'net'
                  ? 'bg-primary text-white shadow-2xs'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              Net Saved
            </button>
          </div>

          <Link
            href="/dashboard"
            className="text-xs font-semibold text-primary hover:underline whitespace-nowrap"
          >
            Analytics &rarr;
          </Link>
        </div>
      </div>

      {/* Graph Canvas */}
      {isLoading ? (
        <div className="h-56 rounded-xl bg-muted/15 animate-pulse flex items-center justify-center text-xs text-muted">
          Loading cash flow graph...
        </div>
      ) : !hasActivity ? (
        <div className="h-56 rounded-xl border border-dashed border-border flex flex-col items-center justify-center text-center px-4 gap-2 text-muted">
          <BarChart3 className="w-6 h-6 text-primary/60" aria-hidden="true" />
          <p className="text-xs">
            Record your first Income or Expense to unlock your 6-month trend graph.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="h-56 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'bars' ? (
                <BarChart data={chartSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="monthLabel"
                    stroke="var(--muted)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="var(--muted)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatAxisRupees}
                  />
                  <RechartsTooltip
                    formatter={(val: unknown, name: unknown) => [
                      formatINR(Math.round(Number(val ?? 0) * 100)),
                      String(name || ''),
                    ]}
                    contentStyle={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      borderRadius: '0.75rem',
                      fontSize: '11px',
                      color: 'var(--foreground)',
                    }}
                  />
                  <Bar
                    dataKey="incomeRupees"
                    name="Income"
                    fill="var(--positive)"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={26}
                  />
                  <Bar
                    dataKey="expenseRupees"
                    name="Expenses"
                    fill="var(--negative)"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={26}
                  />
                </BarChart>
              ) : (
                <AreaChart data={chartSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="vaultNetGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="monthLabel"
                    stroke="var(--muted)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="var(--muted)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatAxisRupees}
                  />
                  <RechartsTooltip
                    formatter={(val: unknown) => [
                      formatINR(Math.round(Number(val ?? 0) * 100)),
                      'Net Saved',
                    ]}
                    contentStyle={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      borderRadius: '0.75rem',
                      fontSize: '11px',
                      color: 'var(--foreground)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="netRupees"
                    name="Net Saved"
                    stroke="var(--primary)"
                    strokeWidth={2.5}
                    fill="url(#vaultNetGradient)"
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-between text-[11px] text-muted px-1">
            <div className="flex items-center gap-3">
              {chartMode === 'bars' ? (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-positive inline-block" />
                    Income
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-negative inline-block" />
                    Expenses
                  </span>
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary inline-block" />
                  Monthly Net Saved (Income &minus; Expenses)
                </span>
              )}
            </div>
            <span>Last 6 months</span>
          </div>
        </div>
      )}
    </section>
  );
}
