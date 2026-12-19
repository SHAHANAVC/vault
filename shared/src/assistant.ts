import { z } from 'zod';
import { planKindEnum } from './plan';

/**
 * Assistant Conversation History Item
 */
export const assistantHistoryItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(1500),
});

/**
 * Request body sent to POST /assistant/chat
 */
export const assistantChatRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Please enter a question for the Vault guide')
    .max(1500, 'Message is too long (maximum 1500 characters)'),
  history: z.array(assistantHistoryItemSchema).max(10).default([]),
});

/**
 * Pre-filled Create Plan form payload generated from user guidance
 */
export const assistantPlanPrefillSchema = z.object({
  kind: planKindEnum,
  name: z.string().trim().max(80).optional(),
  providerName: z.string().trim().max(80).optional(),
  category: z.string().trim().max(60).optional(),
  totalRupees: z.string().trim().max(24).optional(),
  monthlyRupees: z.string().trim().max(24).optional(),
  totalInstallments: z.string().trim().max(8).optional(),
  alreadyPaidRupees: z.string().trim().max(24).optional(),
  alreadyPaidMonths: z.string().trim().max(8).optional(),
  isOngoing: z.boolean().optional(),
  payFromBucketId: z.string().trim().max(64).optional(),
});

/**
 * Pre-filled Transaction form payload generated from user guidance
 */
export const assistantTransactionPrefillSchema = z.object({
  txType: z.enum(['income', 'expense', 'transfer']),
  amountRupees: z.string().trim().max(24).optional(),
  fromBucketId: z.string().trim().max(64).optional(),
  toBucketId: z.string().trim().max(64).optional(),
  category: z.string().trim().max(60).optional(),
  purpose: z.string().trim().max(120).optional(),
});

/**
 * Navigation routes supported by Vault AI Guide quick actions
 */
export const assistantRouteEnum = z.enum([
  '/plans',
  '/buckets',
  '/transactions',
  '/dashboard',
  '/guide',
]);

/**
 * Suggested UI action accompanying an assistant response (strictly read/prefill only)
 */
export const assistantSuggestedActionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('none'),
  }),
  z.object({
    type: z.literal('navigate'),
    label: z.string().trim().min(1).max(80),
    href: assistantRouteEnum,
  }),
  z.object({
    type: z.literal('open_plan_prefill'),
    label: z.string().trim().min(1).max(80),
    prefill: assistantPlanPrefillSchema,
  }),
  z.object({
    type: z.literal('open_transaction_prefill'),
    label: z.string().trim().min(1).max(80),
    prefill: assistantTransactionPrefillSchema,
  }),
]);

/**
 * Structured response returned by POST /assistant/chat
 */
export const assistantChatResponseSchema = z.object({
  reply: z.string().trim().min(1),
  steps: z.array(z.string().trim().min(1)).max(8),
  suggestedAction: assistantSuggestedActionSchema,
  mode: z.enum(['gemini', 'offline_fallback']),
  notice: z.string().trim().optional(),
});

export type AssistantHistoryItem = z.infer<typeof assistantHistoryItemSchema>;
export type AssistantChatRequest = z.infer<typeof assistantChatRequestSchema>;
export type AssistantPlanPrefill = z.infer<typeof assistantPlanPrefillSchema>;
export type AssistantTransactionPrefill = z.infer<typeof assistantTransactionPrefillSchema>;
export type AssistantRoute = z.infer<typeof assistantRouteEnum>;
export type AssistantSuggestedAction = z.infer<typeof assistantSuggestedActionSchema>;
export type AssistantChatResponse = z.infer<typeof assistantChatResponseSchema>;
