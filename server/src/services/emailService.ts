import { AppError } from '../utils/errors';

/**
 * Injectable mail sender abstraction so production uses Brevo HTTPS API
 * while automated tests can inject an in-memory spy cleanly.
 */
export interface EmailSender {
  sendPasswordResetEmail(toEmail: string, toName: string, resetUrl: string): Promise<void>;
}

const BREVO_SMTP_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
const EMAIL_TIMEOUT_MS = 10_000;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class EmailService {
  /**
   * Checks whether Brevo transactional email environment variables are configured.
   */
  static isConfigured(): boolean {
    return Boolean(
      process.env['BREVO_API_KEY']?.trim() &&
        process.env['BREVO_SENDER_EMAIL']?.trim()
    );
  }

  /**
   * Sends a one-time Vault password reset email over HTTPS using Brevo API v3
   * (no outbound SMTP ports required, so cloud hosts like Render/Railway never block it).
   */
  static async sendPasswordResetEmail(
    toEmail: string,
    toName: string,
    resetUrl: string
  ): Promise<void> {
    const apiKey = process.env['BREVO_API_KEY']?.trim();
    const senderEmail = process.env['BREVO_SENDER_EMAIL']?.trim();
    const senderName = process.env['BREVO_SENDER_NAME']?.trim() || 'Vault Family Finance';

    if (!apiKey || !senderEmail) {
      throw new AppError(
        503,
        'Email password reset is not configured on the server yet. Ask your household admin to set BREVO_API_KEY and BREVO_SENDER_EMAIL.'
      );
    }

    const safeName = escapeHtml(toName || 'Vault Member');
    const safeUrl = escapeHtml(resetUrl);

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0F172A; background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 16px;">
        <div style="margin-bottom: 20px;">
          <span style="display: inline-block; padding: 6px 12px; border-radius: 10px; background: #0F766E; color: #FFFFFF; font-weight: 700; font-size: 14px;">Vault</span>
        </div>
        <h1 style="font-size: 20px; margin: 0 0 12px 0; color: #0F172A;">Reset your Vault password</h1>
        <p style="font-size: 14px; line-height: 1.6; color: #475569; margin: 0 0 20px 0;">
          Hi ${safeName}, we received a request to reset your Vault account password. Click the button below to choose a new password.
        </p>
        <p style="margin: 0 0 22px 0;">
          <a href="${safeUrl}" style="display: inline-block; padding: 12px 22px; background: #0F766E; color: #FFFFFF; text-decoration: none; font-weight: 700; font-size: 14px; border-radius: 12px;">
            Set New Password
          </a>
        </p>
        <p style="font-size: 12px; line-height: 1.6; color: #64748B; margin: 0 0 12px 0;">
          This link works once and expires in <strong>15 minutes</strong>. If you didn&apos;t request this reset, you can safely ignore this email.
        </p>
        <p style="font-size: 11px; color: #94A3B8; word-break: break-all; margin: 0;">
          Or paste this link into Chrome: ${safeUrl}
        </p>
      </div>
    `.trim();

    const textContent = `Hi ${toName || 'Vault Member'},\n\nReset your Vault password using this one-time link (expires in 15 minutes):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`;

    const response = await fetch(BREVO_SMTP_ENDPOINT, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender: {
          name: senderName,
          email: senderEmail,
        },
        to: [
          {
            email: toEmail,
            name: toName || toEmail,
          },
        ],
        subject: 'Reset your Vault password',
        htmlContent,
        textContent,
      }),
      signal: AbortSignal.timeout(EMAIL_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new AppError(
        502,
        'Unable to deliver the reset email right now. Please try again in a moment.'
      );
    }
  }
}
