import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { AppConfig } from '../../../config/configuration';
import { passwordResetEmail } from '../email-templates/password-reset-email';
import { verificationEmail } from '../email-templates/verification-email';

const RESET_PASSWORD_ICON_BASE64 =
  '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';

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
    const iconCid = 'reset-password-icon';
    await this.send(
      email,
      passwordResetEmail(fullName, url.toString(), `cid:${iconCid}`),
      [
        {
          filename: 'reset-password-icon.png',
          content: Buffer.from(RESET_PASSWORD_ICON_BASE64, 'base64'),
          cid: iconCid,
          contentType: 'image/png',
          contentDisposition: 'inline',
        },
      ],
    );
  }

  private async send(
    to: string,
    message: { subject: string; text: string; html: string },
    attachments?: nodemailer.SendMailOptions['attachments'],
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
