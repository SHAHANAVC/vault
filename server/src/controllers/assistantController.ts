import { Request, Response } from 'express';
import { assistantChatRequestSchema } from '@vault/shared';
import { AssistantService } from '../services/assistantService';
import { AppError } from '../utils/errors';

export class AssistantController {
  /**
   * POST /assistant/chat
   * Answers user workflow & how-to questions with privacy-safe guidance and optional form prefills.
   */
  static async chat(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ message: 'Authentication required' });
        return;
      }

      const parsed = assistantChatRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          message: 'Invalid assistant request',
          errors: parsed.error.flatten().fieldErrors,
        });
        return;
      }

      const result = await AssistantService.askGuide(
        req.user.householdId,
        req.user.userId,
        parsed.data
      );

      res.status(200).json(result);
    } catch (err: unknown) {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({ message: err.message });
        return;
      }
      res.status(500).json({ message: 'Failed to process Vault guide request' });
    }
  }
}
