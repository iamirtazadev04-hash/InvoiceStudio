jest.mock('@nestjs/common', () => ({
  ForbiddenException: class ForbiddenException extends Error {},
  Injectable: () => (target: unknown) => target,
  NotFoundException: class NotFoundException extends Error {},
}));

import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import type { AuthenticatedUser } from '../../common/guards/auth.guard';
import type { PrismaService } from '../../database/prisma.service';
import { OrganizationsService } from './organizations.service';

describe('OrganizationsService branding', () => {
  const user: AuthenticatedUser = {
    userId: 'user-1',
    sessionId: 'session-1',
    organizationId: 'workspace-1',
    roleCode: 'OWNER',
    permissions: [PERMISSIONS.ORGANIZATION_WRITE],
  };
  const transaction = {
    organization: { update: jest.fn().mockResolvedValue({}) },
    workspaceSettings: {
      upsert: jest.fn().mockResolvedValue({ brandTagline: 'Build with care' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const prisma = {
    organization: { update: jest.fn() },
    $transaction: jest.fn(async (callback: (tx: typeof transaction) => unknown) =>
      callback(transaction),
    ),
  };
  let service: OrganizationsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new OrganizationsService(prisma as unknown as PrismaService);
  });

  it('persists and returns the renamed organization', async () => {
    const organization = {
      id: user.organizationId,
      name: 'Studio North',
      slug: 'jackson-studio',
      defaultCurrency: 'USD',
    };
    transaction.organization.update.mockResolvedValue(organization);

    await expect(
      service.updateName(user, user.organizationId, 'Studio North'),
    ).resolves.toEqual(organization);
    expect(transaction.organization.update).toHaveBeenCalledWith({
      where: { id: user.organizationId },
      data: { name: 'Studio North' },
      select: { id: true, name: true, slug: true, defaultCurrency: true },
    });
  });

  it('rejects attempts to rename another organization', () => {
    expect(() => service.updateName(user, 'workspace-2', 'Studio North')).toThrow(
      NotFoundException,
    );
    expect(transaction.organization.update).not.toHaveBeenCalled();
  });

  it.each(['OWNER', 'ADMIN'])('allows %s to save workspace branding', async (roleCode) => {
    const result = await service.updateBranding(
      { ...user, roleCode },
      ' Workspace ',
      ' Build with care ',
    );

    expect(transaction.organization.update).toHaveBeenCalledWith({
      where: { id: user.organizationId },
      data: { name: 'Workspace' },
    });
    expect(transaction.workspaceSettings.upsert).toHaveBeenCalledWith({
      where: { organizationId: user.organizationId },
      create: {
        organizationId: user.organizationId,
        businessName: 'Workspace',
        brandTagline: 'Build with care',
      },
      update: { businessName: 'Workspace', brandTagline: 'Build with care' },
      select: { brandTagline: true },
    });
    expect(result).toEqual({
      organizationId: user.organizationId,
      businessName: 'Workspace',
      brandTagline: 'Build with care',
    });
  });

  it('rejects non-admin roles before any write', async () => {
    await expect(
      service.updateBranding({ ...user, permissions: [] }, 'Workspace', 'Tagline'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
