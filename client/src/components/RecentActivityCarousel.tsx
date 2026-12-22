'use client';

/**
 * Client Component: RecentActivityCarousel
 *
 * Groups dashboard transactions into compact horizontal swipe/click pages
 * so the Recent Activity card never stretches awkwardly down the page:
 * - Native horizontal CSS scroll-snap track (`overscroll-behavior-x: contain`)
 * - Accessible Prev/Next controls in DOM order before the track, with focus
 *   redirect when hitting either chronological end
 * - Named slide markers (>= 24x24px target size, shape + color active affordance)
 * - `scrollend` (with debounced `scroll` fallback) polite status announcements
 */

import React, { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import { PublicTransaction, formatINR } from '@vault/shared';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRightLeft,
  ChevronLeft,
  ChevronRight,
  Pencil,
  X,
} from 'lucide-react';

const ITEMS_PER_SLIDE = 4;

export interface RecentActivityCarouselProps {
  transactions: PublicTransaction[];
  currentUserId?: string;
  partnerName?: string | null;
  voidingId: string | null;
  onEditTransaction: (tx: PublicTransaction) => void;
  onVoidTransaction: (txId: string) => void;
  resetKey: string;
}

function getNearestSlideIndex(track: HTMLDivElement, slideCount: number): number {
  const children = Array.from(track.children) as HTMLElement[];
  if (children.length === 0) return 0;

  const trackCenter = track.scrollLeft + track.clientWidth / 2;
  let bestIdx = 0;
  let bestDist = Infinity;

  for (let i = 0; i < Math.min(children.length, slideCount); i++) {
    const el = children[i];
    if (!el) continue;
    const elCenter = el.offsetLeft + el.offsetWidth / 2;
    const dist = Math.abs(elCenter - trackCenter);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function RecentActivityCarousel({
  transactions,
  currentUserId,
  partnerName,
  voidingId,
  onEditTransaction,
  onVoidTransaction,
  resetKey,
}: RecentActivityCarouselProps) {
  const slides = useMemo(() => {
    const chunks: PublicTransaction[][] = [];
    for (let i = 0; i < transactions.length; i += ITEMS_PER_SLIDE) {
      chunks.push(transactions.slice(i, i + ITEMS_PER_SLIDE));
    }
    return chunks;
  }, [transactions]);

  const totalSlides = slides.length;
  const trackRef = useRef<HTMLDivElement>(null);
  const prevButtonRef = useRef<HTMLButtonElement>(null);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const lastSettledRef = useRef(0);
  const userInitiatedRef = useRef(false);
  const pendingTargetRef = useRef<{ index: number; startLeft: number } | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const [prevResetKey, setPrevResetKey] = useState(resetKey);

  // Reset active page cleanly when search/month/scope filters change
  if (resetKey !== prevResetKey) {
    setPrevResetKey(resetKey);
    setActiveIndex(0);
    setAnnouncement('');
  }

  // Synchronize scroll track to start silently when filter set changes
  useEffect(() => {
    pendingTargetRef.current = null;
    userInitiatedRef.current = false;
    lastSettledRef.current = 0;
    const track = trackRef.current;
    if (track && track.scrollLeft !== 0) {
      track.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [resetKey, totalSlides]);

  const currentSlide = Math.min(activeIndex, Math.max(0, totalSlides - 1));

  // Redirect focus cleanly if a boundary control becomes disabled while focused
  const handleSettle = useCallback(() => {
    const track = trackRef.current;
    if (!track || totalSlides <= 1) return;

    const pending = pendingTargetRef.current;
    if (pending && Math.abs(track.scrollLeft - pending.startLeft) < 2) {
      // Ignore stray settle at the origin before requested smooth scroll starts
      return;
    }

    const settled = getNearestSlideIndex(track, totalSlides);
    pendingTargetRef.current = null;

    setActiveIndex((prev) => (prev === settled ? prev : settled));

    if (settled === 0 && document.activeElement === prevButtonRef.current) {
      nextButtonRef.current?.focus();
    } else if (settled === totalSlides - 1 && document.activeElement === nextButtonRef.current) {
      prevButtonRef.current?.focus();
    }

    if (userInitiatedRef.current && settled !== lastSettledRef.current) {
      lastSettledRef.current = settled;
      setAnnouncement(`Slide ${settled + 1} of ${totalSlides}`);
    }
  }, [totalSlides]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || totalSlides <= 1) return;

    let rafId: number | null = null;
    let settleTimer: number | null = null;
    const supportsScrollEnd = 'onscrollend' in window;

    const handleScroll = () => {
      userInitiatedRef.current = true;

      if (!pendingTargetRef.current) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
        }
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          if (!trackRef.current || pendingTargetRef.current) return;
          const nearest = getNearestSlideIndex(trackRef.current, totalSlides);
          setActiveIndex((prev) => (prev === nearest ? prev : nearest));
        });
      }

      if (!supportsScrollEnd) {
        if (settleTimer !== null) {
          window.clearTimeout(settleTimer);
        }
        settleTimer = window.setTimeout(() => {
          settleTimer = null;
          handleSettle();
        }, 120);
      }
    };

    track.addEventListener('scroll', handleScroll, { passive: true });
    if (supportsScrollEnd) {
      track.addEventListener('scrollend', handleSettle);
    }

    return () => {
      track.removeEventListener('scroll', handleScroll);
      if (supportsScrollEnd) {
        track.removeEventListener('scrollend', handleSettle);
      }
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
    };
  }, [totalSlides, handleSettle]);

  const scrollToSlide = (targetIndex: number) => {
    const track = trackRef.current;
    if (!track || totalSlides <= 1) return;

    const clamped = Math.max(0, Math.min(totalSlides - 1, targetIndex));
    const slideEl = track.children[clamped] as HTMLElement | undefined;
    if (!slideEl) return;

    userInitiatedRef.current = true;
    const targetLeft = slideEl.offsetLeft;
    pendingTargetRef.current = { index: clamped, startLeft: track.scrollLeft };
    setActiveIndex(clamped);

    // If scroll position is already at destination, settle synchronously
    if (Math.abs(targetLeft - track.scrollLeft) < 2) {
      pendingTargetRef.current = null;
      return;
    }

    track.scrollBy({
      left: targetLeft - track.scrollLeft,
    });
  };

  const handleStep = (delta: -1 | 1) => {
    const base = pendingTargetRef.current ? pendingTargetRef.current.index : currentSlide;
    scrollToSlide(base + delta);
  };

  const startItem = currentSlide * ITEMS_PER_SLIDE + 1;
  const endItem = Math.min((currentSlide + 1) * ITEMS_PER_SLIDE, transactions.length);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Recent activity slides"
      className="space-y-2.5 pt-1"
    >
      {/* Controls bar positioned in DOM before the scroll track (shown when > 1 slide) */}
      {totalSlides > 1 && (
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="text-[11px] font-medium text-muted tabular-nums">
            Showing <strong className="text-foreground">{startItem}&ndash;{endItem}</strong> of{' '}
            <strong className="text-foreground">{transactions.length}</strong>
          </span>

          <div className="flex items-center gap-1.5">
            <button
              ref={prevButtonRef}
              type="button"
              onClick={() => handleStep(-1)}
              disabled={currentSlide === 0}
              aria-label="Previous activity slide"
              className="min-w-[30px] min-h-[30px] rounded-lg border border-border bg-background hover:bg-muted/15 disabled:opacity-40 disabled:cursor-not-allowed text-foreground flex items-center justify-center transition-colors cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>

            <span className="text-[11px] font-bold text-foreground font-mono tabular-nums min-w-[38px] text-center">
              {currentSlide + 1} / {totalSlides}
            </span>

            <button
              ref={nextButtonRef}
              type="button"
              onClick={() => handleStep(1)}
              disabled={currentSlide >= totalSlides - 1}
              aria-label="Next activity slide"
              className="min-w-[30px] min-h-[30px] rounded-lg border border-border bg-background hover:bg-muted/15 disabled:opacity-40 disabled:cursor-not-allowed text-foreground flex items-center justify-center transition-colors cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Horizontal Scroll-Snap Carousel Track */}
      <div
        ref={trackRef}
        tabIndex={totalSlides > 1 ? 0 : undefined}
        role="group"
        aria-label="Activity pages"
        className="vault-carousel-track no-scrollbar focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-xl"
      >
        {slides.map((group, slideIdx) => (
          <div
            key={`slide-${slideIdx}-${group[0]?.id || slideIdx}`}
            role="group"
            aria-roledescription="slide"
            aria-label={`${slideIdx + 1} of ${totalSlides}`}
            className="vault-carousel-slide space-y-2.5 p-0.5"
          >
            {group.map((tx) => {
              const isIncome = tx.type === 'income';
              const isExpense = tx.type === 'expense';
              const isTransfer = tx.type === 'transfer';
              const isCreator = tx.createdBy === currentUserId;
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
                          {isCreator ? 'You' : partnerName || 'Partner'}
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
                          onClick={() => onEditTransaction(tx)}
                          className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                          title="Edit this entry"
                          aria-label="Edit transaction"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onVoidTransaction(tx.id)}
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
            })}
          </div>
        ))}
      </div>

      {/* Visually hidden polite announcement updated only after user-initiated scroll settles */}
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {/* Named Page Dot Markers (>= 24x24px clickable targets, pill expansion + color affordance) */}
      {totalSlides > 1 && (
        <nav
          aria-label="Choose an activity slide"
          className="flex flex-wrap items-center justify-center gap-1 pt-0.5"
        >
          {slides.map((group, idx) => {
            const isActive = currentSlide === idx;
            const slideFrom = idx * ITEMS_PER_SLIDE + 1;
            const slideTo = slideFrom + group.length - 1;
            return (
              <button
                key={`marker-${idx}`}
                type="button"
                onClick={() => scrollToSlide(idx)}
                aria-current={isActive ? 'true' : undefined}
                aria-label={`Go to page ${idx + 1} (items ${slideFrom} to ${slideTo})`}
                className="min-w-[24px] min-h-[24px] px-1 flex items-center justify-center cursor-pointer touch-manipulation rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
              >
                <span
                  aria-hidden="true"
                  className={`block h-2 rounded-full transition-all duration-200 ${
                    isActive
                      ? 'w-5 bg-primary ring-2 ring-primary/25'
                      : 'w-2 bg-muted/40 hover:bg-muted/70'
                  }`}
                />
              </button>
            );
          })}
        </nav>
      )}
    </section>
  );
}
