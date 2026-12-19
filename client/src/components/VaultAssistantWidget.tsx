'use client';

/**
 * Client Component: VaultAssistantWidget
 *
 * Accessible floating Vault AI Guide button + top-layer `<dialog>` panel:
 * - Understands English, Manglish, and Malayalam workflow questions
 * - Explains exact step-by-step actions using visible account names only
 * - Provides 1-click Safe Form Prefill actions (`/plans`, `+ Income`, `- Expense`, `Transfer`, `/buckets`)
 * - Uses native `<dialog closedby="any">` + `showModal()` with pointer-bounds light-dismiss fallback
 */

import React, { useState, useRef, useEffect, useId } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  AssistantChatResponse,
  AssistantSuggestedAction,
  AssistantTransactionPrefill,
} from '@vault/shared';
import { useAskAssistant } from '../lib/assistantHooks';
import {
  Sparkles,
  X,
  Send,
  ShieldCheck,
  ArrowRight,
  RotateCcw,
  Loader2,
  Bot,
} from 'lucide-react';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  steps?: string[];
  suggestedAction?: AssistantSuggestedAction;
  mode?: AssistantChatResponse['mode'];
  notice?: string;
  isError?: boolean;
}

const STARTER_PROMPTS = [
  'Laptop EMI ₹60,000, already paid ₹10,000, monthly from PNB — how to add?',
  'Oralk kadam koduthu ₹2,500, engane add aakkum?',
  'How do I transfer money from Bank to Cash in Hand?',
  'How do I add an ongoing LIC / RD savings plan?',
];

export interface VaultAssistantWidgetProps {
  onOpenTransactionPrefill: (prefill: AssistantTransactionPrefill) => void;
}

export function VaultAssistantWidget({
  onOpenTransactionPrefill,
}: VaultAssistantWidgetProps) {
  const router = useRouter();
  const pathname = usePathname();
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const turnCounterRef = useRef(0);

  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);

  const askMutation = useAskAssistant();

  // Keep React open state in sync with native dialog `close` event & reset stale returnValue
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      setIsOpen(false);
    };

    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, []);

  // Fallback light-dismiss for browsers without native `<dialog closedby="any">` (e.g., Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const handlePointerDown = (e: PointerEvent) => {
      if (dialog.open) {
        pressedOutside = isOutside(e);
      }
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (dialog.open && pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  // Auto-scroll message feed when turns arrive
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [turns, askMutation.isPending, isOpen]);

  const openDialog = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
      setIsOpen(true);
    }
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const closeDialog = () => {
    dialogRef.current?.close();
  };

  const submitQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || askMutation.isPending) return;

    turnCounterRef.current += 1;
    const userTurnId = `u-${turnCounterRef.current}`;
    const nextTurns: ChatTurn[] = [
      ...turns,
      { id: userTurnId, role: 'user', content: trimmed },
    ];
    setTurns(nextTurns);
    setDraft('');

    // Build bounded API history from previous turns (excluding current user prompt & errors)
    const history = turns
      .filter((t) => !t.isError)
      .slice(-8)
      .map((t) => ({ role: t.role, content: t.content }));

    try {
      const response = await askMutation.mutateAsync({
        message: trimmed,
        history,
      });

      turnCounterRef.current += 1;
      const replyId = `a-${turnCounterRef.current}`;
      setTurns((prev) => [
        ...prev,
        {
          id: replyId,
          role: 'assistant',
          content: response.reply,
          steps: response.steps,
          suggestedAction: response.suggestedAction,
          mode: response.mode,
          notice: response.notice,
        },
      ]);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Could not get an answer right now. Please try again.';
      turnCounterRef.current += 1;
      const errId = `e-${turnCounterRef.current}`;
      setTurns((prev) => [
        ...prev,
        {
          id: errId,
          role: 'assistant',
          content: message,
          isError: true,
        },
      ]);
    }
  };

  const handleActionClick = (action: AssistantSuggestedAction) => {
    if (action.type === 'none') return;

    closeDialog();

    if (action.type === 'navigate') {
      router.push(action.href);
      return;
    }

    if (action.type === 'open_plan_prefill') {
      try {
        window.sessionStorage.setItem(
          'vault_assistant_plan_prefill',
          JSON.stringify(action.prefill)
        );
      } catch {
        // Ignore storage quota issues safely
      }
      if (pathname === '/plans') {
        window.dispatchEvent(new Event('vault:open-plan-prefill'));
      } else {
        router.push('/plans');
      }
      return;
    }

    if (action.type === 'open_transaction_prefill') {
      onOpenTransactionPrefill(action.prefill);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitQuestion(draft);
    }
  };

  return (
    <>
      {/* Floating AI Guide Trigger Pill (sits cleanly above mobile bottom dock & desktop bottom-right dock) */}
      <button
        type="button"
        onClick={openDialog}
        aria-label="Open Vault AI Guide chatbot"
        aria-haspopup="dialog"
        className="fixed right-4 bottom-[5.25rem] sm:right-5 sm:bottom-[5.25rem] z-40 inline-flex items-center gap-2 h-11 px-3.5 rounded-full bg-primary hover:bg-primary-hover text-white shadow-lg border border-white/15 cursor-pointer transition-all hover:scale-[1.03] active:scale-95"
      >
        <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="text-xs font-extrabold tracking-tight">AI Guide</span>
      </button>

      {/* Top-layer Native Modal Dialog with Light Dismiss */}
      <dialog
        ref={dialogRef}
        closedby="any"
        aria-labelledby={titleId}
        className="vault-ai-dialog w-[min(430px,calc(100dvw-1.5rem))] h-[min(600px,calc(100dvh-2rem))] rounded-2xl border border-border bg-card text-foreground shadow-2xl p-0 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border bg-card shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1
                id={titleId}
                className="text-sm font-extrabold tracking-tight text-foreground truncate"
              >
                Vault AI Guide
              </h1>
              <p className="text-[11px] text-muted truncate">
                Ask in Malayalam, Manglish, or English
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {turns.length > 0 && (
              <button
                type="button"
                onClick={() => setTurns([])}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-muted hover:text-foreground hover:bg-background transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={closeDialog}
              aria-label="Close Vault AI Guide"
              className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-muted hover:text-foreground hover:bg-background transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Privacy Promise Pill */}
        <div className="px-4 py-2 bg-emerald-500/5 border-b border-border flex items-center gap-2 text-[11px] text-muted shrink-0">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <span>
            Privacy-safe: Never shares ₹ balances, transactions, or partner secrets.
          </span>
        </div>

        {/* Scrollable Chat History */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-background/40 overscroll-contain">
          {turns.length === 0 ? (
            <div className="space-y-3">
              <div className="rounded-2xl border border-border bg-card p-3.5 text-xs text-foreground leading-relaxed shadow-xs">
                <p className="font-bold text-foreground mb-1">
                  Namaskaram! Where should you record what?
                </p>
                <p className="text-muted">
                  Ask me about any EMI, loan, kuri, LIC/RD savings, lending money
                  (&ldquo;kadam koduthu&rdquo;), or daily transfer — I&apos;ll give
                  exact steps and even pre-fill the form for you.
                </p>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted mb-2">
                  Try asking
                </p>
                <div className="flex flex-col gap-1.5">
                  {STARTER_PROMPTS.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => void submitQuestion(sample)}
                      className="text-left text-xs font-medium px-3 py-2.5 rounded-xl border border-border bg-card hover:border-primary/50 hover:bg-primary/5 text-foreground transition-colors cursor-pointer"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            turns.map((turn) => (
              <div
                key={turn.id}
                className={`flex flex-col ${
                  turn.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs ${
                    turn.role === 'user'
                      ? 'bg-primary text-white rounded-br-sm'
                      : turn.isError
                      ? 'bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-bl-sm'
                      : 'bg-card border border-border text-foreground rounded-bl-sm space-y-2.5'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{turn.content}</p>

                  {turn.steps && turn.steps.length > 0 && (
                    <ol className="space-y-1.5 pt-1 border-t border-border/70">
                      {turn.steps.map((step, idx) => (
                        <li key={`${turn.id}-s-${idx}`} className="flex items-start gap-2">
                          <span className="w-4 h-4 rounded-full bg-primary/15 text-primary font-extrabold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <span className="text-foreground/90">{step}</span>
                        </li>
                      ))}
                    </ol>
                  )}

                  {turn.suggestedAction && turn.suggestedAction.type !== 'none' && (
                    <button
                      type="button"
                      onClick={() => handleActionClick(turn.suggestedAction!)}
                      className="w-full inline-flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white font-bold text-xs shadow-sm transition-colors cursor-pointer"
                    >
                      <span className="truncate">{turn.suggestedAction.label}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  )}

                  {turn.notice && (
                    <p className="text-[10px] text-muted border-t border-border/60 pt-1.5">
                      {turn.notice}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}

          {askMutation.isPending && (
            <div className="flex items-center gap-2 text-xs text-muted px-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" aria-hidden="true" />
              <span>Preparing step-by-step guidance...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitQuestion(draft);
          }}
          className="p-3 border-t border-border bg-card flex items-end gap-2 shrink-0"
        >
          <textarea
            ref={inputRef}
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            maxLength={1500}
            placeholder="Ask in Malayalam, Manglish or English..."
            aria-label="Ask Vault AI Guide a question"
            className="flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
          />
          <button
            type="submit"
            disabled={!draft.trim() || askMutation.isPending}
            aria-label="Send question"
            className="w-11 h-11 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </dialog>
    </>
  );
}
