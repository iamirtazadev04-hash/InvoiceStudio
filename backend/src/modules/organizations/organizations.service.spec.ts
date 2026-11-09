jest.mock('@nestjs/common', () => {
  class NotFoundException extends Error {}
  return {
    Injectable: () => (target: unknown) => target,
    NotFoundException,
  };
});

import { NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../../common/guards/auth.guard';
import type { PrismaService } from '../../database/prisma.service';
import { OrganizationsService } from './organizations.service';

describe('OrganizationsService.updateName', () => {
  const user: AuthenticatedUser = {
    userId: 'user-1',
    sessionId: 'session-1',
    organizationId: 'organization-1',
    roleCode: 'ADMIN',
    permissions: ['organization:write'],
  };
  const prisma = {
    organization: { update: jest.fn() },
    organizationMember: { findMany: jest.fn() },
  };
  const service = new OrganizationsService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('persists and returns the renamed organization', async () => {
    const organization = {
      id: user.organizationId,
      name: 'Studio North',
      slug: 'jackson-studio',
      defaultCurrency: 'USD',
    };
    prisma.organization.update.mockResolvedValue(organization);

    await expect(
      service.updateName(user, user.organizationId, 'Studio North'),
    ).resolves.toEqual(organization);
    expect(prisma.organization.update).toHaveBeenCalledWith({
      where: { id: user.organizationId },
      data: { name: 'Studio North' },
      select: { id: true, name: true, slug: true, defaultCurrency: true },
    });
  });

  it('rejects attempts to rename another organization', () => {
    expect(() => service.updateName(user, 'organization-2', 'Studio North')).toThrow(
      NotFoundException,
    );
    expect(prisma.organization.update).not.toHaveBeenCalled();
  });
});
