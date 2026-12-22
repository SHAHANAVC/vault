import { Request, Response } from 'express';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
} from '@vault/shared';
import { AuthService } from '../services/authService';
import { setAuthCookie, clearAuthCookie } from '../utils/cookies';
import { AppError } from '../utils/errors';

export class AuthController {
  static async register(req: Request, res: Response): Promise<void> {
    try {
      const parsedBody = registerSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          message: 'Invalid registration input',
          errors: parsedBody.error.flatten().fieldErrors,
        });
        return;
      }

      const inviteToken =
        typeof req.body.inviteToken === 'string'
          ? req.body.inviteToken.trim()
          : undefined;

      const { user, token } = await AuthService.register(parsedBody.data, inviteToken);
      setAuthCookie(res, token);
      res.status(201).json({ user });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Registration failed';
      res.status(400).json({ message });
    }
  }

  static async login(req: Request, res: Response): Promise<void> {
    try {
      const parsedBody = loginSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          message: 'Invalid login credentials format',
          errors: parsedBody.error.flatten().fieldErrors,
        });
        return;
      }

      const { user, token } = await AuthService.login(parsedBody.data);
      setAuthCookie(res, token);
      res.status(200).json({ user });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed';
      res.status(401).json({ message });
    }
  }

  static async logout(_req: Request, res: Response): Promise<void> {
    clearAuthCookie(res);
    res.status(200).json({ message: 'Logged out successfully' });
  }

  static async getMe(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ message: 'Unauthorized' });
        return;
      }

      const data = await AuthService.getMe(req.user.userId);
      res.status(200).json(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to retrieve profile';
      res.status(500).json({ message });
    }
  }

  static async forgotPassword(req: Request, res: Response): Promise<void> {
    try {
      const parsedBody = forgotPasswordSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          message: 'Please provide a valid email address',
          errors: parsedBody.error.flatten().fieldErrors,
        });
        return;
      }

      const originHeader =
        typeof req.headers.origin === 'string' ? req.headers.origin : undefined;

      await AuthService.requestPasswordReset(parsedBody.data, originHeader);
      res.status(200).json({
        message:
          'If an account exists for that email, a password reset link has been sent. Please check your inbox and Spam folder.',
      });
    } catch (err: unknown) {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({ message: err.message });
        return;
      }
      res.status(500).json({ message: 'Failed to process password reset request' });
    }
  }

  static async verifyResetToken(req: Request, res: Response): Promise<void> {
    try {
      const tokenParam = req.query['token'];
      const rawToken = typeof tokenParam === 'string' ? tokenParam : '';
      const result = await AuthService.verifyResetToken(rawToken);
      res.status(200).json(result);
    } catch {
      res.status(500).json({ valid: false });
    }
  }

  static async resetPassword(req: Request, res: Response): Promise<void> {
    try {
      const parsedBody = resetPasswordSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          message:
            parsedBody.error.errors[0]?.message || 'Invalid password reset submission',
          errors: parsedBody.error.flatten().fieldErrors,
        });
        return;
      }

      await AuthService.resetPasswordWithToken(parsedBody.data);
      res.status(200).json({
        message: 'Your password has been updated. You can now sign in with your new password.',
      });
    } catch (err: unknown) {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({ message: err.message });
        return;
      }
      res.status(500).json({ message: 'Failed to reset password' });
    }
  }

  static async changePassword(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ message: 'Authentication required' });
        return;
      }

      const parsedBody = changePasswordSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          message:
            parsedBody.error.errors[0]?.message || 'Invalid password change input',
          errors: parsedBody.error.flatten().fieldErrors,
        });
        return;
      }

      await AuthService.changePassword(req.user.userId, parsedBody.data);
      res.status(200).json({ message: 'Password updated successfully' });
    } catch (err: unknown) {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({ message: err.message });
        return;
      }
      res.status(500).json({ message: 'Failed to update password' });
    }
  }
}
