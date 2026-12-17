import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import nodemailer from 'nodemailer';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { PrismaService } from '../../database/prisma.service';
import { AppConfig } from '../../config/configuration';
import { isAllowedSmtpPort, resolvesToPublicAddress } from '../../common/network/public-host';
import { encryptSmtpPassword } from '../../common/crypto/smtp-credentials';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { UpdateEmailSettingsDto } from './dto/update-email-settings.dto';

export interface WorkspaceSettingsResponse {
  businessName: string | null;
  brandTagline: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  taxId: string | null;
  logoUrl: string | null;
  defaultCurrency: string | null;
  defaultTaxRate: number | null;
  invoicePrefix: string | null;
  defaultNotes: string | null;
  remindersEnabled: boolean;
}

type SettingsRecord = {
  businessName?: string | null;
  brandTagline?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  taxId?: string | null;
  logoUrl?: string | null;
  defaultCurrency?: string | null;
  defaultTaxRate?: Prisma.Decimal | number | null;
  invoicePrefix?: string | null;
  defaultNotes?: string | null;
  remindersEnabled?: boolean;
};

function toTaxRateNumber(value: SettingsRecord['defaultTaxRate']): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return value;
  if (value instanceof Prisma.Decimal) return value.toNumber();
  const decimal = new Prisma.Decimal(value);
  return decimal.isZero() ? 0 : decimal.toNumber();
}

function toResponse(settings: SettingsRecord | null, remindersEnabled = false): WorkspaceSettingsResponse {
  return {
    businessName: settings?.businessName ?? null,
    brandTagline: settings?.brandTagline ?? null,
    email: settings?.email ?? null,
    phone: settings?.phone ?? null,
    address: settings?.address ?? null,
    taxId: settings?.taxId ?? null,
    logoUrl: settings?.logoUrl ?? null,
    defaultCurrency: settings?.defaultCurrency ?? null,
    defaultTaxRate: toTaxRateNumber(settings?.defaultTaxRate),
    invoicePrefix: settings?.invoicePrefix ?? null,
    defaultNotes: settings?.defaultNotes ?? null,
    remindersEnabled,
  };
}

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService, private readonly config: AppConfig) {}

  async getEmailSettings(user: AuthenticatedUser) {
    const settings = await this.prisma.emailSettings.findUnique({
      where: { organizationId: user.organizationId },
      select: { host: true, port: true, secure: true, authUser: true, fromName: true, fromEmail: true, verifiedAt: true },
    });
    if (!settings) return { configured: false, verified: false };
    const { verifiedAt, ...safeSettings } = settings;
    return { configured: true, verified: Boolean(verifiedAt), ...safeSettings };
  }

  async updateEmailSettings(user: AuthenticatedUser, dto: UpdateEmailSettingsDto) {
    if (!isAllowedSmtpPort(dto.port)) {
      throw new BadRequestException('SMTP port must be 25, 465, 587 or 2525');
    }
    if (!(await resolvesToPublicAddress(dto.host))) {
      throw new BadRequestException('SMTP host must be a public mail server');
    }
    const verifier = nodemailer.createTransport({
      host: dto.host,
      port: dto.port,
      secure: dto.secure,
      auth: { user: dto.authUser, pass: dto.password },
    });
    try {
      await verifier.verify();
    } catch {
      throw new ServiceUnavailableException('SMTP settings could not be verified. Check the host and credentials.');
    } finally {
      verifier.close();
    }
    const encrypted = encryptSmtpPassword(dto.password, this.config.smtpEncryptionKey);
    const settings = await this.prisma.emailSettings.upsert({
      where: { organizationId: user.organizationId },
      create: {
        organizationId: user.organizationId,
        host: dto.host,
        port: dto.port,
        secure: dto.secure,
        authUser: dto.authUser,
        ...encrypted,
        fromName: dto.fromName,
        fromEmail: dto.fromEmail,
        verifiedAt: new Date(),
      },
      update: {
        host: dto.host,
        port: dto.port,
        secure: dto.secure,
        authUser: dto.authUser,
        ...encrypted,
        fromName: dto.fromName,
        fromEmail: dto.fromEmail,
        verifiedAt: new Date(),
      },
      select: { host: true, port: true, secure: true, authUser: true, fromName: true, fromEmail: true },
    });
    return { configured: true, ...settings };
  }

  async getSettings(user: AuthenticatedUser): Promise<WorkspaceSettingsResponse> {
    const [settings, organization] = await Promise.all([
      this.prisma.workspaceSettings.findUnique({
        where: { organizationId: user.organizationId },
      }),
      this.prisma.organization.findUnique({
        where: { id: user.organizationId },
        select: { remindersEnabled: true },
      }),
    ]);

    return toResponse(settings, organization?.remindersEnabled ?? false);
  }

  async updateSettings(
    user: AuthenticatedUser,
    dto: UpdateSettingsDto,
  ): Promise<WorkspaceSettingsResponse> {
    const data: Prisma.WorkspaceSettingsCreateInput = {
      organization: { connect: { id: user.organizationId } },
      businessName: dto.businessName?.trim() || null,
      email: dto.email ?? null,
      phone: dto.phone ?? null,
      address: dto.address ?? null,
      taxId: dto.taxId ?? null,
      logoUrl: dto.logoUrl ?? null,
      defaultCurrency: dto.defaultCurrency ?? null,
      defaultTaxRate:
        dto.defaultTaxRate !== undefined && dto.defaultTaxRate !== null
          ? new Prisma.Decimal(dto.defaultTaxRate)
          : null,
      invoicePrefix: dto.invoicePrefix ?? null,
      defaultNotes: dto.defaultNotes ?? null,
    };

    const updateData: Prisma.WorkspaceSettingsUpdateInput = {
      ...(dto.businessName?.trim() && { businessName: dto.businessName.trim() }),
      ...(dto.email !== undefined && { email: dto.email }),
      ...(dto.phone !== undefined && { phone: dto.phone }),
      ...(dto.address !== undefined && { address: dto.address }),
      ...(dto.taxId !== undefined && { taxId: dto.taxId }),
      ...(dto.logoUrl !== undefined && { logoUrl: dto.logoUrl }),
      ...(dto.defaultCurrency !== undefined && { defaultCurrency: dto.defaultCurrency }),
      ...(dto.defaultTaxRate !== undefined && {
        defaultTaxRate:
          dto.defaultTaxRate !== null ? new Prisma.Decimal(dto.defaultTaxRate) : null,
      }),
      ...(dto.invoicePrefix !== undefined && { invoicePrefix: dto.invoicePrefix }),
      ...(dto.defaultNotes !== undefined && { defaultNotes: dto.defaultNotes }),
    };

    const settings = await this.prisma.$transaction(async (transaction) => {
      const requestedName = dto.businessName?.trim();
      const organizationUpdate: Prisma.OrganizationUpdateInput = {
        ...(requestedName && { name: requestedName }),
        ...(dto.defaultTemplateKey !== undefined && { defaultTemplateKey: dto.defaultTemplateKey }),
        ...(dto.defaultFontKey !== undefined && { defaultFontKey: dto.defaultFontKey }),
        ...(dto.defaultAccentColor !== undefined && { defaultAccentColor: dto.defaultAccentColor }),
        ...(dto.remindersEnabled !== undefined && { remindersEnabled: dto.remindersEnabled }),
      };
      if (Object.keys(organizationUpdate).length > 0) {
        await transaction.organization.update({
          where: { id: user.organizationId },
          data: organizationUpdate,
        });
      }
      const organizationName = requestedName ?? (await transaction.organization.findUnique({
        where: { id: user.organizationId },
        select: { name: true },
      }))?.name ?? null;
      const saved = await transaction.workspaceSettings.upsert({
        where: { organizationId: user.organizationId },
        create: { ...data, businessName: organizationName },
        update: updateData,
      });
      const current = await transaction.organization.findUnique({
        where: { id: user.organizationId },
        select: { remindersEnabled: true },
      });
      return { saved, remindersEnabled: current?.remindersEnabled ?? false };
    });

    return toResponse(settings.saved, settings.remindersEnabled);
  }
}
