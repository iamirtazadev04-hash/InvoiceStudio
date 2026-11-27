import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import nodemailer, { type Transporter, type SendMailOptions } from 'nodemailer';
import { AppConfig } from '../../../config/configuration';
import { passwordResetEmail } from '../email-templates/password-reset-email';
import { verificationEmail } from '../email-templates/verification-email';

@Injectable()
export class AuthMailService {
  private readonly logger = new Logger(AuthMailService.name);
  private transporter?: Transporter;

  constructor(private readonly config: AppConfig) {}

  isConfigured(): boolean {
    return Boolean(
      this.config.mailHost &&
        this.config.mailFrom &&
        this.config.mailUser &&
        this.config.mailPassword,
    );
  }

  assertConfigured(): void {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'Email delivery is not configured. Configure SMTP before using account email flows.',
      );
    }
  }

  async sendVerificationEmail(
    email: string,
    fullName: string,
    token: string,
  ): Promise<void> {
    const url = new URL('/verify-email', this.config.appPublicUrl);
    url.searchParams.set('token', token);
    const iconUrl = new URL('/figma/53b62.svg', this.config.appPublicUrl);
    await this.send(
      email,
      verificationEmail(fullName, url.toString(), iconUrl.toString()),
    );
  }

  async sendPasswordResetEmail(
    email: string,
    fullName: string,
    token: string,
  ): Promise<void> {
    const url = new URL('/reset-password', this.config.appPublicUrl);
    url.searchParams.set('token', token);
    const iconUrl = new URL('/figma/reset-password-icon.png', this.config.appPublicUrl);
    await this.send(
      email,
      passwordResetEmail(fullName, url.toString(), iconUrl.toString()),
    );
  }

  async sendEmail(options: {
    to: string;
    cc?: string[];
    bcc?: string[];
    subject: string;
    text: string;
    html: string;
  }): Promise<void> {
    this.assertConfigured();
    try {
      await this.getTransporter().sendMail({
        from: this.config.mailFrom,
        to: options.to,
        ...(options.cc?.length ? { cc: options.cc } : {}),
        ...(options.bcc?.length ? { bcc: options.bcc } : {}),
        subject: options.subject,
        text: options.text,
        html: options.html,
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.error('Could not send email: ' + detail);
      throw new ServiceUnavailableException(
        `Email delivery failed: ${detail}`,
      );
    }
  }

  private async send(
    to: string,
    message: { subject: string; text: string; html: string },
    attachments?: SendMailOptions['attachments'],
  ): Promise<void> {
    this.assertConfigured();
    try {
      await this.getTransporter().sendMail({
        from: this.config.mailFrom,
        to,
        subject: message.subject,
        text: message.text,
        html: message.html,
        attachments,
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.error('Could not send account email: ' + detail);
      throw new ServiceUnavailableException(
        `Email delivery failed: ${detail}`,
      );
    }
  }

  private getTransporter(): Transporter {
    if (!this.transporter) {
      const auth =
        this.config.mailUser && this.config.mailPassword
          ? {
              user: this.config.mailUser,
              pass: this.config.mailPassword,
            }
          : undefined;

      if (this.config.mailHost?.toLowerCase().includes('gmail') && auth) {
        this.transporter = nodemailer.createTransport({
          service: 'gmail',
          auth,
        });
      } else {
        this.transporter = nodemailer.createTransport({
          host: this.config.mailHost,
          port: this.config.mailPort,
          secure: this.config.mailSecure,
          ...(auth ? { auth } : {}),
        });
      }
    }
    return this.transporter;
  }
}
