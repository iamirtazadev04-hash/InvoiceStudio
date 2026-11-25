import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { PrismaService } from '../../database/prisma.service';
import { UpdateSettingsDto } from './dto/update-settings.dto';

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
};

function toTaxRateNumber(value: SettingsRecord['defaultTaxRate']): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return value;
  if (value instanceof Prisma.Decimal) return value.toNumber();
  const decimal = new Prisma.Decimal(value);
  return decimal.isZero() ? 0 : decimal.toNumber();
}

function toResponse(settings: SettingsRecord | null): WorkspaceSettingsResponse {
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
  };
}

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSettings(user: AuthenticatedUser): Promise<WorkspaceSettingsResponse> {
    const settings = await this.prisma.workspaceSettings.findUnique({
      where: { organizationId: user.organizationId },
    });

    return toResponse(settings);
  }

  async updateSettings(
    user: AuthenticatedUser,
    dto: UpdateSettingsDto,
  ): Promise<WorkspaceSettingsResponse> {
    const data: Prisma.WorkspaceSettingsCreateInput = {
      organization: { connect: { id: user.organizationId } },
      businessName: dto.businessName ?? null,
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
      ...(dto.businessName !== undefined && { businessName: dto.businessName }),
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

    const settings = await this.prisma.workspaceSettings.upsert({
      where: { organizationId: user.organizationId },
      create: data,
      update: updateData,
    });

    return toResponse(settings);
  }
}
