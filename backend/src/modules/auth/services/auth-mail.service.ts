import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import nodemailer, { type Transporter, type SendMailOptions } from 'nodemailer';
import { AppConfig } from '../../../config/configuration';
import { passwordResetEmail } from '../email-templates/password-reset-email';
import { passwordChangedEmail } from '../email-templates/password-changed-email';
import { verificationEmail } from '../email-templates/verification-email';
import { formatLogEvent } from '../../../common/logging/log-redaction';
import { PrismaService } from '../../../database/prisma.service';
import { decryptSmtpPassword } from '../../../common/crypto/smtp-credentials';

@Injectable()
export class AuthMailService {
  private readonly logger = new Logger(AuthMailService.name);
  private transporter?: Transporter;
  private readonly organizationTransporters = new Map<string, { updatedAt: Date; transporter: Transporter }>();

  constructor(private readonly config: AppConfig, private readonly prisma: PrismaService) {}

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
    const iconUrl = new URL('/figma/verify-email-icon.png', this.config.appPublicUrl);
    const logoUrl = new URL('/figma/email-logo.png', this.config.appPublicUrl);
    await this.send(
      email,
      verificationEmail(fullName, url.toString(), iconUrl.toString(), logoUrl.toString()),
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
    const logoUrl = new URL('/figma/email-logo.png', this.config.appPublicUrl);
    await this.send(
      email,
      passwordResetEmail(fullName, url.toString(), iconUrl.toString(), logoUrl.toString()),
    );
  }

  async sendPasswordChangedEmail(
    email: string,
    fullName: string,
  ): Promise<void> {
    const iconUrl = new URL('/figma/reset-password-icon.png', this.config.appPublicUrl);
    await this.send(
      email,
      passwordChangedEmail(fullName, iconUrl.toString()),
    );
  }

  async sendEmail(options: {
    organizationId: string;
    to: string;
    cc?: string[];
    bcc?: string[];
    subject: string;
    text: string;
    html: string;
  }): Promise<void> {
    try {
      const [tenantSettings, workspaceSettings] = await Promise.all([
        this.prisma.emailSettings.findFirst({
          where: { organizationId: options.organizationId, verifiedAt: { not: null } },
        }),
        this.prisma.workspaceSettings.findUnique({
          where: { organizationId: options.organizationId },
          select: { email: true },
        }),
      ]);
      const transporter = tenantSettings
        ? this.getOrganizationTransporter(options.organizationId, tenantSettings)
        : (this.assertConfigured(), this.getTransporter());
      const from = tenantSettings
        ? { name: tenantSettings.fromName, address: tenantSettings.fromEmail }
        : this.config.mailFrom;
      const replyTo = workspaceSettings?.email?.trim() || undefined;
      await transporter.sendMail({
        from,
        ...(replyTo ? { replyTo } : {}),
        to: options.to,
        ...(options.cc?.length ? { cc: options.cc } : {}),
        ...(options.bcc?.length ? { bcc: options.bcc } : {}),
        subject: options.subject,
        text: options.text,
        html: options.html,
      });
    } catch (error) {
      this.logger.error(formatLogEvent({
        event: 'smtp_delivery_failed',
        errorName: error instanceof Error ? error.name : 'UnknownError',
        errorCode: (error as any)?.code,
        responseCode: (error as any)?.responseCode,
      }));
      throw new ServiceUnavailableException(
        'Email delivery failed. Please try again later.',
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
      this.logger.error(formatLogEvent({
        event: 'account_email_delivery_failed',
        errorName: error instanceof Error ? error.name : 'UnknownError',
        errorCode: (error as any)?.code,
        responseCode: (error as any)?.responseCode,
      }));
      throw new ServiceUnavailableException(
        'Email delivery failed. Please try again later.',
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

  private getOrganizationTransporter(
    organizationId: string,
    settings: {
      host: string;
      port: number;
      secure: boolean;
      authUser: string;
      passwordCiphertext: string;
      passwordIv: string;
      passwordAuthTag: string;
      updatedAt: Date;
    },
  ): Transporter {
    const existing = this.organizationTransporters.get(organizationId);
    if (existing?.updatedAt.getTime() === settings.updatedAt.getTime()) {
      return existing.transporter;
    }
    existing?.transporter.close();
    const transporter = nodemailer.createTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.secure,
      auth: {
        user: settings.authUser,
        pass: decryptSmtpPassword(settings, this.config.smtpEncryptionKey),
      },
    });
    this.organizationTransporters.set(organizationId, { updatedAt: settings.updatedAt, transporter });
    return transporter;
  }
}
