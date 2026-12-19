import {
  assistantChatRequestSchema,
  assistantChatResponseSchema,
  assistantSuggestedActionSchema,
} from '../assistant';

describe('Vault AI Guide Schemas', () => {
  describe('assistantChatRequestSchema', () => {
    it('accepts valid Malayalam/Manglish query and defaults empty history', () => {
      const result = assistantChatRequestSchema.safeParse({
        message: 'Enik laptop EMI 60000 nd 10000 adachu ini PNB nn pokanam',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.history).toEqual([]);
      }
    });

    it('rejects empty/whitespace messages and over-limit history', () => {
      expect(
        assistantChatRequestSchema.safeParse({ message: '   ' }).success
      ).toBe(false);

      const tooLongHistory = Array.from({ length: 11 }, (_, idx) => ({
        role: idx % 2 === 0 ? ('user' as const) : ('assistant' as const),
        content: `Turn ${idx}`,
      }));

      expect(
        assistantChatRequestSchema.safeParse({
          message: 'How to add EMI?',
          history: tooLongHistory,
        }).success
      ).toBe(false);
    });
  });

  describe('assistantSuggestedActionSchema & assistantChatResponseSchema', () => {
    it('validates an open_plan_prefill response', () => {
      const payload = {
        reply: 'Open EMIs & Plans and add Laptop EMI with ongoing paid ₹10,000.',
        steps: [
          'Go to EMIs & Plans.',
          'Choose Loan / EMI and tick Ongoing plan.',
        ],
        suggestedAction: {
          type: 'open_plan_prefill' as const,
          label: 'Open Pre-filled Laptop EMI Form',
          prefill: {
            kind: 'emi' as const,
            name: 'Laptop EMI',
            totalRupees: '60000',
            alreadyPaidRupees: '10000',
            isOngoing: true,
          },
        },
        mode: 'gemini' as const,
      };

      const parsed = assistantChatResponseSchema.safeParse(payload);
      expect(parsed.success).toBe(true);
    });

    it('validates an open_transaction_prefill and rejects unsafe navigate routes', () => {
      const txAction = assistantSuggestedActionSchema.safeParse({
        type: 'open_transaction_prefill',
        label: 'Pre-fill Lent Transfer',
        prefill: {
          txType: 'transfer',
          amountRupees: '5000',
          purpose: 'Loan to Rahul',
        },
      });
      expect(txAction.success).toBe(true);

      const badNav = assistantSuggestedActionSchema.safeParse({
        type: 'navigate',
        label: 'External Link',
        href: 'https://evil.example',
      });
      expect(badNav.success).toBe(false);
    });
  });
});
