jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: unknown) => target,
  Optional: () => () => undefined,
}));
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {
    get = jest.fn();
  },
}));

import { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../../common/guards/auth.guard';
import type { PrismaService } from '../../database/prisma.service';
import { SettingsService } from './settings.service';

describe('SettingsService', () => {
  const user: AuthenticatedUser = {
    userId: 'user-1',
    sessionId: 'session-1',
    organizationId: 'organization-1',
    roleCode: 'OWNER',
    permissions: ['organization:read', 'organization:write'],
  };

  const prisma: any = {
    organization: { update: jest.fn(), findUnique: jest.fn().mockResolvedValue({ name: 'Workspace' }) },
    workspaceSettings: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
    $transaction: jest.fn((callback: (transaction: any) => unknown) =>
      callback(prisma),
    ),
  };

  const service = new SettingsService(prisma as unknown as PrismaService, {} as any);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns null defaults when no row exists', async () => {
    prisma.workspaceSettings.findUnique.mockResolvedValue(null);

    await expect(service.getSettings(user)).resolves.toEqual({
      businessName: null,
      brandTagline: null,
      email: null,
      phone: null,
      address: null,
      taxId: null,
      logoUrl: null,
      defaultCurrency: null,
      defaultTaxRate: null,
      invoicePrefix: null,
      defaultNotes: null,
      remindersEnabled: false,
    });
    expect(prisma.workspaceSettings.findUnique).toHaveBeenCalledWith({
      where: { organizationId: user.organizationId },
    });
  });

  it('returns only business fields and converts Decimal tax rate to a number', async () => {
    prisma.workspaceSettings.findUnique.mockResolvedValue({
      id: 'settings-1',
      organizationId: user.organizationId,
      businessName: 'Studio North',
      brandTagline: 'Beautiful invoices',
      email: 'billing@studio.test',
      phone: '+14155552671',
      address: '1 Main Street',
      taxId: 'TAX-1',
      logoUrl: 'https://example.test/logo.png',
      defaultCurrency: 'USD',
      defaultTaxRate: new Prisma.Decimal('0.2'),
      invoicePrefix: 'STU',
      defaultNotes: 'Thank you',
      createdAt: new Date('2026-01-01'),
      updatedAt: new Date('2026-01-02'),
    });

    const result = await service.getSettings(user);

    expect(result.defaultTaxRate).toBe(0.2);
    expect(result).not.toHaveProperty('id');
    expect(result).not.toHaveProperty('organizationId');
    expect(result).not.toHaveProperty('createdAt');
    expect(result).not.toHaveProperty('updatedAt');
    expect(Object.keys(result).sort()).toEqual(
      [
        'address',
        'brandTagline',
        'businessName',
        'defaultCurrency',
        'defaultNotes',
        'defaultTaxRate',
        'email',
        'invoicePrefix',
        'logoUrl',
        'phone',
        'remindersEnabled',
        'taxId',
      ].sort(),
    );
  });

  it('uses the organization name when businessName is omitted on first update', async () => {
    prisma.workspaceSettings.upsert.mockResolvedValue({
      businessName: 'Workspace',
      defaultCurrency: 'USD',
      defaultTaxRate: new Prisma.Decimal('0.2'),
    });

    await service.updateSettings(user, { defaultCurrency: 'USD', defaultTaxRate: 0.2 });

    expect(prisma.workspaceSettings.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: user.organizationId },
        create: expect.objectContaining({
          organization: { connect: { id: user.organizationId } },
          businessName: 'Workspace',
          email: null,
          phone: null,
          address: null,
          taxId: null,
          logoUrl: null,
          defaultCurrency: 'USD',
          invoicePrefix: null,
          defaultNotes: null,
        }),
      }),
    );
    const create = prisma.workspaceSettings.upsert.mock.calls[0][0].create;
    expect(create.defaultTaxRate.toNumber()).toBe(0.2);
  });

  it('updates only provided fields and clears explicit nulls', async () => {
    prisma.workspaceSettings.upsert.mockResolvedValue({
      businessName: null,
      defaultCurrency: 'EUR',
      defaultTaxRate: null,
    });

    const result = await service.updateSettings(user, {
      defaultCurrency: 'EUR',
      defaultTaxRate: null,
      defaultNotes: null,
    });

    expect(prisma.workspaceSettings.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: {
          defaultCurrency: 'EUR',
          defaultTaxRate: null,
          defaultNotes: null,
        },
      }),
    );
    expect(result.defaultNotes).toBeNull();
    expect(result.defaultTaxRate).toBeNull();
  });

  it('scopes every lookup and write to the authenticated organization', async () => {
    prisma.workspaceSettings.findUnique.mockResolvedValue(null);
    prisma.workspaceSettings.upsert.mockResolvedValue({});

    await service.getSettings(user);
    await service.updateSettings(user, { invoicePrefix: 'ORG' });

    expect(prisma.workspaceSettings.findUnique).toHaveBeenCalledWith({
      where: { organizationId: 'organization-1' },
    });
    expect(prisma.workspaceSettings.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { organizationId: 'organization-1' } }),
    );
  });
});
