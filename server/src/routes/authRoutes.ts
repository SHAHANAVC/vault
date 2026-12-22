import { Router } from 'express';
import { AuthController } from '../controllers/authController';
import { authenticate } from '../middlewares/authenticate';
import { authLimiter, passwordResetLimiter } from '../middlewares/rateLimiters';

export const authRouter = Router();

authRouter.post('/register', authLimiter, AuthController.register);
authRouter.post('/login', authLimiter, AuthController.login);
authRouter.post('/logout', AuthController.logout);
authRouter.get('/me', authenticate, AuthController.getMe);

// Password Reset & Change Password
authRouter.post('/forgot-password', passwordResetLimiter, AuthController.forgotPassword);
authRouter.get('/reset-password/verify', AuthController.verifyResetToken);
authRouter.post('/reset-password', passwordResetLimiter, AuthController.resetPassword);
authRouter.post('/change-password', authenticate, authLimiter, AuthController.changePassword);
