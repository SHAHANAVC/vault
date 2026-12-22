import { Types } from 'mongoose';
import bcrypt from 'bcryptjs';
import {
  RegisterInput,
  LoginInput,
  PublicUser,
  ForgotPasswordInput,
  ResetPasswordInput,
  ChangePasswordInput,
} from '@vault/shared';
import { User, IUser } from '../models/User';
import { Household } from '../models/Household';
import { Invite } from '../models/Invite';
import { PasswordResetToken } from '../models/PasswordResetToken';
import { hashToken, generateInviteToken } from '../utils/crypto';
import { signJwt } from '../utils/jwt';
import { runInTransaction } from '../utils/transaction';
import { EmailSender, EmailService } from './emailService';
import { AppError, BadRequestError, NotFoundError } from '../utils/errors';

/**
 * BCrypt Cost Factor 12:
 * 2^12 = 4,096 key derivation rounds.
 * Takes ~200-300ms on modern server CPUs—safely mitigating offline dictionary
 * attacks while preserving a responsive user registration experience.
 */
const BCRYPT_SALT_ROUNDS = 12;

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export interface UserWithPartnerProfile {
  user: PublicUser;
  partner: {
    id: string;
    name: string;
    email: string;
  } | null;
}

function toPublicUser(user: IUser, partnerId: string | null = null): PublicUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    householdId: user.householdId.toString(),
    partnerId: partnerId,
    createdAt: user.createdAt.toISOString(),
  };
}

export class AuthService {
  /**
   * Registers a user and sets up their household inside ONE MongoDB transaction session.
   * If an inviteToken is supplied, joins the existing inviter's household instead.
   */
  static async register(input: RegisterInput, inviteToken?: string): Promise<AuthResult> {
    const normalizedEmail = input.email.trim().toLowerCase();

    // Check if user with this email already exists before starting heavy hashing
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      throw new Error('An account with this email address already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

    let createdUser: IUser | null = null;
    let partnerId: string | null = null;

    await runInTransaction(async (session) => {
      if (inviteToken) {
        // Joining via Partner Invite
        const tokenHash = hashToken(inviteToken);
        const invite = await Invite.findOne({
          tokenHash,
          status: 'pending',
          expiresAt: { $gt: new Date() },
        }).session(session ?? null);

        if (!invite) {
          throw new Error('Invalid or expired invite token');
        }

        const household = await Household.findById(invite.householdId).session(session ?? null);
        if (!household) {
          throw new Error('Associated partner household not found');
        }

        if (household.members.length >= 2) {
          throw new Error(
            'This partner household already has the maximum of 2 members'
          );
        }

        partnerId = invite.invitedBy.toString();

        const [userDoc] = await User.create(
          [
            {
              name: input.name.trim(),
              email: normalizedEmail,
              passwordHash,
              householdId: household._id,
            },
          ],
          { session }
        );

        if (!userDoc) {
          throw new Error('Failed to create user record');
        }
        createdUser = userDoc;

        // Add user to household members
        household.members.push(createdUser._id as Types.ObjectId);
        await household.save({ session });

        // Mark invite accepted
        invite.status = 'accepted';
        invite.usedBy = createdUser._id as Types.ObjectId;
        await invite.save({ session });
      } else {
        // Creating independent household
        const [householdDoc] = await Household.create(
          [
            {
              members: [],
            },
          ],
          { session }
        );

        if (!householdDoc) {
          throw new Error('Failed to create household record');
        }

        const [userDoc] = await User.create(
          [
            {
              name: input.name.trim(),
              email: normalizedEmail,
              passwordHash,
              householdId: householdDoc._id,
            },
          ],
          { session }
        );

        if (!userDoc) {
          throw new Error('Failed to create user record');
        }
        createdUser = userDoc;

        householdDoc.members.push(createdUser._id as Types.ObjectId);
        await householdDoc.save({ session });
      }
    });

    if (!createdUser) {
      throw new Error('Registration failed to complete transaction');
    }

    const token = signJwt({
      userId: (createdUser as IUser)._id.toString(),
      householdId: (createdUser as IUser).householdId.toString(),
    });

    return {
      user: toPublicUser(createdUser, partnerId),
      token,
    };
  }

  /**
   * Authenticates user with explicit error responses for email vs password mismatches.
   */
  static async login(input: LoginInput): Promise<AuthResult> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      throw new Error('Email does not exist');
    }

    const isMatch = await bcrypt.compare(input.password, user.passwordHash);
    if (!isMatch) {
      throw new Error('Incorrect password');
    }

    // Determine partner ID if household has 2 members
    const household = await Household.findById(user.householdId);
    let partnerId: string | null = null;
    if (household && household.members.length > 1) {
      const partnerObjId = household.members.find(
        (m) => m.toString() !== user._id.toString()
      );
      if (partnerObjId) {
        partnerId = partnerObjId.toString();
      }
    }

    const token = signJwt({
      userId: user._id.toString(),
      householdId: user.householdId.toString(),
    });

    return {
      user: toPublicUser(user, partnerId),
      token,
    };
  }

  /**
   * Returns current user data and partner's safe display profile.
   */
  static async getMe(userId: string): Promise<UserWithPartnerProfile> {
    const user = await User.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const household = await Household.findById(user.householdId);
    let partnerProfile: UserWithPartnerProfile['partner'] = null;
    let partnerId: string | null = null;

    if (household && household.members.length > 1) {
      const partnerObjId = household.members.find(
        (m) => m.toString() !== user._id.toString()
      );
      if (partnerObjId) {
        partnerId = partnerObjId.toString();
        const partnerUser = await User.findById(partnerObjId);
        if (partnerUser) {
          partnerProfile = {
            id: partnerUser._id.toString(),
            name: partnerUser.name,
            email: partnerUser.email,
          };
        }
      }
    }

    return {
      user: toPublicUser(user, partnerId),
      partner: partnerProfile,
    };
  }

  /**
   * Resolves a strictly allowlisted frontend origin so forged request Origin
   * headers can never redirect password reset emails to an external domain.
   */
  private static resolveTrustedClientUrl(originHeader?: string): string {
    const envClientUrl = process.env['CLIENT_URL']?.replace(/\/$/, '');
    const defaultLocal = 'http://localhost:3000';
    const allowlist = new Set<string>([defaultLocal, 'http://127.0.0.1:3000']);
    if (envClientUrl) {
      allowlist.add(envClientUrl);
    }

    const candidate = originHeader?.replace(/\/$/, '');
    if (candidate && allowlist.has(candidate)) {
      return candidate;
    }

    return envClientUrl || defaultLocal;
  }

  /**
   * Initiates a one-time, 15-minute password reset email via Brevo HTTPS API.
   * Returns an identical response whether or not the email exists to prevent
   * account enumeration attacks.
   */
  static async requestPasswordReset(
    input: ForgotPasswordInput,
    originHeader?: string,
    emailSenderOverride?: EmailSender
  ): Promise<{ sent: true }> {
    const sender = emailSenderOverride ?? EmailService;
    if (!emailSenderOverride && !EmailService.isConfigured()) {
      throw new AppError(
        503,
        'Email password reset is not configured on the server yet. Ask your household admin to configure Brevo email settings.'
      );
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    // Preserve uniform timing & response when email is not registered
    if (!user) {
      return { sent: true };
    }

    // Invalidate any older pending reset links for this user
    await PasswordResetToken.deleteMany({
      userId: user._id,
      usedAt: { $exists: false },
    });

    const { rawToken, tokenHash } = generateInviteToken();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    await PasswordResetToken.create({
      userId: user._id,
      tokenHash,
      expiresAt,
    });

    const baseUrl = AuthService.resolveTrustedClientUrl(originHeader);
    const resetUrl = `${baseUrl}/reset-password?token=${rawToken}`;

    await sender.sendPasswordResetEmail(user.email, user.name, resetUrl);
    return { sent: true };
  }

  /**
   * Checks whether a raw reset token exists, is unused, and has not expired.
   */
  static async verifyResetToken(rawToken: string): Promise<{ valid: boolean }> {
    const cleaned = rawToken.trim();
    if (cleaned.length < 16) {
      return { valid: false };
    }

    const tokenHash = hashToken(cleaned);
    const doc = await PasswordResetToken.findOne({
      tokenHash,
      usedAt: { $exists: false },
      expiresAt: { $gt: new Date() },
    })
      .select('_id')
      .lean();

    return { valid: Boolean(doc) };
  }

  /**
   * Atomically consumes a one-time reset token and updates the user's passwordHash
   * inside a MongoDB transaction session.
   */
  static async resetPasswordWithToken(input: ResetPasswordInput): Promise<void> {
    const tokenHash = hashToken(input.token);
    const newHash = await bcrypt.hash(input.newPassword, BCRYPT_SALT_ROUNDS);

    await runInTransaction(async (session) => {
      const consumedToken = await PasswordResetToken.findOneAndUpdate(
        {
          tokenHash,
          usedAt: { $exists: false },
          expiresAt: { $gt: new Date() },
        },
        {
          $set: { usedAt: new Date() },
        },
        {
          returnDocument: 'after',
          session: session ?? undefined,
        }
      );

      if (!consumedToken) {
        throw new BadRequestError(
          'This reset link is invalid or has expired. Please request a new password reset email.'
        );
      }

      const updatedUser = await User.findByIdAndUpdate(
        consumedToken.userId,
        {
          $set: { passwordHash: newHash },
        },
        {
          returnDocument: 'after',
          session: session ?? undefined,
        }
      );

      if (!updatedUser) {
        throw new NotFoundError('User account no longer exists');
      }
    });
  }

  /**
   * Updates the authenticated user's password after verifying their current password.
   */
  static async changePassword(
    userId: string,
    input: ChangePasswordInput
  ): Promise<void> {
    const user = await User.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    const matches = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError(401, 'Current password is incorrect');
    }

    user.passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_SALT_ROUNDS);
    await user.save();
  }
}
