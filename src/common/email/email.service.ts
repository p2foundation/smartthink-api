import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly resend?: Resend;
  private readonly from: string;
  private readonly appUrl: string;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('RESEND_API_KEY');
    this.from = this.config.get<string>('EMAIL_FROM') ?? 'noreply@smartthinkllc.com';
    this.appUrl = this.config.get<string>('APP_URL') ?? 'http://localhost:3000';

    if (apiKey) {
      this.resend = new Resend(apiKey);
    } else {
      this.logger.warn('RESEND_API_KEY not set — emails will be logged only');
    }
  }

  async sendVerificationEmail(to: string, firstName: string, token: string): Promise<void> {
    const verifyUrl = `${this.appUrl.replace(/\/$/, '')}/verify-email?token=${encodeURIComponent(token)}`;
    const subject = 'Verify your SmartThink account';
    const html = `
      <div style="font-family: Arial, sans-serif; color: #111;">
        <h2>Welcome to SmartThink, ${firstName}!</h2>
        <p>Please verify your email to activate your account.</p>
        <p>
          <a href="${verifyUrl}" style="display:inline-block;padding:10px 16px;background:#0b5fff;color:#fff;text-decoration:none;border-radius:6px;">
            Verify Email
          </a>
        </p>
        <p>If the button doesn't work, copy and paste this link:</p>
        <p>${verifyUrl}</p>
        <p style="margin-top:16px;">If you didn't create this account, you can ignore this email.</p>
      </div>
    `;

    await this.sendEmail(to, subject, html);
  }

  async sendWelcomeEmail(to: string, firstName: string): Promise<void> {
    const subject = 'Welcome to SmartThink';
    const html = `
      <div style="font-family: Arial, sans-serif; color: #111;">
        <h2>Welcome, ${firstName}!</h2>
        <p>Your SmartThink account is verified and ready.</p>
        <p>Start learning or explore our catalog to level up your cybersecurity skills.</p>
        <p style="margin-top:16px;">If you need help, just reply to this email.</p>
      </div>
    `;
    await this.sendEmail(to, subject, html);
  }

  async sendPasswordResetEmail(to: string, firstName: string, token: string): Promise<void> {
    const resetUrl = `${this.appUrl.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(token)}`;
    const subject = 'Reset your SmartThink password';
    const html = `
      <div style="font-family: Arial, sans-serif; color: #111;">
        <h2>Hi ${firstName},</h2>
        <p>We received a request to reset your password.</p>
        <p>
          <a href="${resetUrl}" style="display:inline-block;padding:10px 16px;background:#0b5fff;color:#fff;text-decoration:none;border-radius:6px;">
            Reset Password
          </a>
        </p>
        <p>If the button doesn't work, copy and paste this link:</p>
        <p>${resetUrl}</p>
        <p>This link expires in 1 hour.</p>
        <p style="margin-top:16px;">If you didn’t request this, you can ignore this email.</p>
      </div>
    `;
    await this.sendEmail(to, subject, html);
  }

  async sendTwoFactorCode(to: string, firstName: string, code: string): Promise<void> {
    const subject = 'Your SmartThink verification code';
    const html = `
      <div style="font-family: Arial, sans-serif; color: #111;">
        <h2>Hi ${firstName},</h2>
        <p>Use this verification code to finish signing in:</p>
        <p style="font-size: 24px; letter-spacing: 4px; font-weight: bold;">${code}</p>
        <p>This code expires in 10 minutes.</p>
        <p style="margin-top:16px;">If you didn’t request this, please reset your password immediately.</p>
      </div>
    `;

    await this.sendEmail(to, subject, html);
  }

  private async sendEmail(to: string, subject: string, html: string): Promise<void> {
    if (!this.resend) {
      this.logger.log(`[Email stub] To: ${to} | Subject: ${subject}`);
      return;
    }

    await this.resend.emails.send({
      from: this.from,
      to,
      subject,
      html,
    });
  }
}
