import { useMutation } from '@tanstack/react-query';
import {
  AssistantChatRequest,
  AssistantChatResponse,
  assistantChatResponseSchema,
} from '@vault/shared';

/**
 * Sends a workflow question to POST /api/assistant/chat and returns structured
 * Vault guidance plus optional safe form pre-fill actions.
 */
export function useAskAssistant() {
  return useMutation<AssistantChatResponse, Error, AssistantChatRequest>({
    mutationFn: async (payload: AssistantChatRequest) => {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message =
          typeof body?.message === 'string' && body.message.trim()
            ? body.message
            : 'Unable to reach Vault AI Guide right now.';
        throw new Error(message);
      }

      const parsed = assistantChatResponseSchema.safeParse(body);
      if (!parsed.success) {
        throw new Error('Unexpected response format from Vault AI Guide.');
      }
      return parsed.data;
    },
  });
}
