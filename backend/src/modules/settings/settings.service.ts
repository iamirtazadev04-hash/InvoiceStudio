import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { PrismaService } from '../../database/prisma.service';
import { UpdateSettingsDto } from './dto/update-settings.dto';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSettings(user: AuthenticatedUser) {
    const settings = await this.prisma.workspaceSettings.findUnique({
      where: { organizationId: user.organizationId },
    });

    if (!settings) {
      return {
        businessName: null,
        email: null,
        phone: null,
        address: null,
        taxId: null,
        logoUrl: null,
        defaultCurrency: null,
        defaultTaxRate: null,
        invoicePrefix: null,
        defaultNotes: null,
      };
    }

    return {
      ...settings,
      defaultTaxRate: settings.defaultTaxRate
        ? settings.defaultTaxRate.toNumber()
        : null,
    };
  }

  async updateSettings(user: AuthenticatedUser, dto: UpdateSettingsDto) {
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

    return {
      ...settings,
      defaultTaxRate: settings.defaultTaxRate
        ? settings.defaultTaxRate.toNumber()
        : null,
    };
  }
}
