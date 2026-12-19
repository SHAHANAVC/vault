import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate';
import { assistantLimiter } from '../middlewares/rateLimiters';
import { AssistantController } from '../controllers/assistantController';

const router = Router();

// All Vault AI Guide endpoints require authenticated household session
router.use(authenticate);

// POST /assistant/chat (rate-limited to protect free-tier quota)
router.post('/chat', assistantLimiter, AssistantController.chat);

export { router as assistantRoutes };
