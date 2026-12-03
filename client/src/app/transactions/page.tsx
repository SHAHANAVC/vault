'use client';

/**
 * Client Component: /transactions
 * 
 * Server vs Client Component Rationale:
 * 1. App Router pages that consume dynamic URL search params for filtering and pagination
 *    must either read `searchParams` prop in a Server Component or use `useSearchParams()`
 *    in a Client Component wrapped in a `<Suspense>` boundary.
 * 2. We use `'use client'` wrapped in `<Suspense>` because transactions require rich, dynamic
 *    client-side interactivity:
 *    - Modal dialogs for recording single, transfer, split-income, and split-transfer transactions.
 *    - TanStack Query cache synchronization (`useTransactions` with `placeholderData: keepPreviousData`).
 *    - Debounced search inputs and filter changes without full-page document reloads.
 *    - Collapsible transaction split-allocation inspections.
 *    - Void and group-void interactive confirmation states.
 */

import React, { Suspense, useState, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  TransactionQueryInput,
  TransactionType,
} from '@vault/shared';
import { useAuthMe, useBuckets } from '../../lib/bucketHooks';
import { AppNavbar } from '../../components/AppNavbar';
import { TransactionsFilterBar } from '../../components/TransactionsFilterBar';
import { TransactionsList } from '../../components/TransactionsList';
import { TransactionModal } from '../../components/TransactionModal';
import { Receipt } from 'lucide-react';

function TransactionsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: authData } = useAuthMe();
  const { data: bucketsData } = useBuckets();
  const buckets = bucketsData?.buckets || [];

  const currentUserId = authData?.user?.id;

  // Transaction Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<
    'income' | 'expense' | 'transfer' | 'single' | 'split-income' | 'split-transfer'
  >('income');

  // Parse query filters from searchParams
  const query: TransactionQueryInput = useMemo(() => {
    const pageStr = searchParams.get('page');
    const limitStr = searchParams.get('limit');
    const bucketId = searchParams.get('bucketId') || undefined;
    const typeStr = searchParams.get('type') || undefined;
    const category = searchParams.get('category') || undefined;
    const createdByParam = searchParams.get('createdBy');
    const createdBy = createdByParam === 'all' ? undefined : (createdByParam || 'me');
    const fromDate = searchParams.get('fromDate') || undefined;
    const toDate = searchParams.get('toDate') || undefined;
    const minAmountStr = searchParams.get('minAmount');
    const maxAmountStr = searchParams.get('maxAmount');
    const search = searchParams.get('search') || undefined;
    const includeVoidedStr = searchParams.get('includeVoided');
    const sort = (searchParams.get('sort') as 'date_desc' | 'date_asc') || 'date_desc';

    return {
      page: pageStr ? parseInt(pageStr, 10) : 1,
      limit: limitStr ? parseInt(limitStr, 10) : 20,
      bucketId,
      type: typeStr ? (typeStr as TransactionType) : undefined,
      category,
      createdBy,
      fromDate,
      toDate,
      minAmount: minAmountStr ? parseInt(minAmountStr, 10) : undefined,
      maxAmount: maxAmountStr ? parseInt(maxAmountStr, 10) : undefined,
      search,
      includeVoided: includeVoidedStr === 'true',
      sort,
    };
  }, [searchParams]);

  // Page navigation helper
  const handlePageChange = (newPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', newPage.toString());
    router.push(`/transactions?${params.toString()}`);
  };

  // Clear filters helper
  const handleClearFilters = () => {
    router.push('/transactions');
  };

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      {/* Unified Top Navbar + Mobile Bottom Dock */}
      <AppNavbar
        onOpenIncome={() => {
          setModalMode('income');
          setModalOpen(true);
        }}
        onOpenExpense={() => {
          setModalMode('expense');
          setModalOpen(true);
        }}
        onOpenTransfer={() => {
          setModalMode('transfer');
          setModalOpen(true);
        }}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 sm:pb-10 space-y-5 min-w-0">
        {/* Page Heading */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
              <Receipt className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
              <span>Transactions Ledger</span>
            </h1>
            <p className="text-xs text-muted mt-0.5">
              Search and filter all household income, expenses, transfers and splits
            </p>
          </div>
        </div>

        {/* Filter Controls Bar */}
        <section aria-label="Transaction filters" className="min-w-0">
          <TransactionsFilterBar onClear={handleClearFilters} />
        </section>

        {/* Transactions List with Server Pagination */}
        <section aria-label="Transaction records list" className="min-w-0">
          <TransactionsList
            currentUserId={currentUserId}
            query={query}
            showPagination={true}
            onPageChange={handlePageChange}
            onClearFilters={handleClearFilters}
            onNewTransaction={() => {
              setModalMode('single');
              setModalOpen(true);
            }}
            onSplitSalary={() => {
              setModalMode('split-income');
              setModalOpen(true);
            }}
          />
        </section>
      </main>

      {/* Transaction Modal */}
      <TransactionModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        buckets={buckets}
        initialMode={modalMode}
      />
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <p className="text-xs text-muted">Loading transactions...</p>
        </div>
      }
    >
      <TransactionsContent />
    </Suspense>
  );
}
