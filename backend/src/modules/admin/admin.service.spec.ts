import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { AppConfig } from '../../config/configuration';
import { PrismaService } from '../../database/prisma.service';
import { AdminService } from './admin.service';
import { isSuperAdmin } from './super-admin.guard';

function setup(email = 'Owner@Example.com', allowed = 'owner@example.com, other@example.com') {
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue({ email, status: 'ACTIVE' }) },
    organization: { findUnique: jest.fn().mockResolvedValue({ name: 'Acme', createdAt: new Date(0) }) },
    organizationMember: {
      findMany: jest.fn().mockResolvedValue([
        {
          joinedAt: new Date(0),
          role: { code: 'OWNER' },
          user: { id: 'u1', fullName: 'Ann', email: 'ann@example.com', status: 'ACTIVE' },
        },
      ]),
    },
    client: { count: jest.fn().mockResolvedValue(3) },
    invoice: { count: jest.fn().mockResolvedValue(5) },
    session: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 's1',
          createdAt: new Date('2026-12-01T10:00:00Z'),
          revokedAt: new Date('2026-12-01T12:00:00Z'),
          expiresAt: new Date('2099-01-01'),
          absoluteExpiresAt: new Date('2099-01-01'),
          userAgent: 'Chrome',
          user: { fullName: 'Ann', email: 'ann@example.com' },
        },
      ]),
      groupBy: jest
        .fn()
        .mockResolvedValue([{ userId: 'u1', _max: { createdAt: new Date('2026-12-01T10:00:00Z') } }]),
    },
  };
  const config = { superAdminEmails: allowed.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean) };
  const service = new AdminService(prisma as unknown as PrismaService, config as AppConfig);
  return { prisma, config, service };
}

const owner: AuthenticatedUser = {
  userId: 'u1',
  sessionId: 's1',
  organizationId: 'org-1',
  roleCode: 'OWNER',
  permissions: ['members:manage'],
};

describe('admin access', () => {
  it('recognises super admins by email, case-insensitively', async () => {
    const { prisma, config } = setup();
    await expect(isSuperAdmin(prisma as never, config as AppConfig, 'u1')).resolves.toBe(true);
  });

  it('refuses everyone when no super admin emails are configured', async () => {
    const { prisma, config } = setup('owner@example.com', '');
    await expect(isSuperAdmin(prisma as never, config as AppConfig, 'u1')).resolves.toBe(false);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('refuses disabled accounts and unlisted emails', async () => {
    const disabled = setup();
    disabled.prisma.user.findUnique.mockResolvedValue({ email: 'owner@example.com', status: 'DISABLED' });
    await expect(isSuperAdmin(disabled.prisma as never, disabled.config as AppConfig, 'u1')).resolves.toBe(false);
    const stranger = setup('someone@example.com');
    await expect(isSuperAdmin(stranger.prisma as never, stranger.config as AppConfig, 'u1')).resolves.toBe(false);
  });

  it('reports workspace admin rights from the members permission', async () => {
    const { service } = setup('someone@example.com');
    await expect(service.access(owner)).resolves.toEqual({ superAdmin: false, workspaceAdmin: true, role: 'OWNER' });
    await expect(service.access({ ...owner, roleCode: 'MEMBER', permissions: [] })).resolves.toEqual({
      superAdmin: false,
      workspaceAdmin: false,
      role: 'MEMBER',
    });
  });
});

describe('workspace admin view', () => {
  it('lists members with their last sign-in and hides IP addresses', async () => {
    const { service, prisma } = setup();
    const result = await service.workspace(owner);
    expect(prisma.session.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { organizationId: 'org-1' } }),
    );
    expect(result.counts).toEqual({ members: 1, clients: 3, invoices: 5 });
    expect(result.members[0]).toMatchObject({ email: 'ann@example.com', role: 'OWNER' });
    expect(result.members[0]?.lastLoginAt).toEqual(new Date('2026-12-01T10:00:00Z'));
    expect(result.logins[0]).toMatchObject({ active: false, endedBy: 'signed_out' });
    expect(result.logins[0]).not.toHaveProperty('ipAddress');
  });
});
