import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { AppConfig } from '../../config/configuration';
import { PrismaService } from '../../database/prisma.service';
import { isSuperAdmin } from './super-admin.guard';

const PAGE_SIZE = 100;
const DAY_MS = 24 * 60 * 60 * 1000;

type LoginRow = {
  createdAt: Date;
  revokedAt: Date | null;
  expiresAt: Date;
  absoluteExpiresAt: Date;
};

/** A session counts as signed in until it is revoked (sign-out) or expires. */
function loginState(session: LoginRow, now: Date) {
  const endedAt =
    session.revokedAt ??
    (session.expiresAt <= now || session.absoluteExpiresAt <= now
      ? new Date(Math.min(session.expiresAt.getTime(), session.absoluteExpiresAt.getTime()))
      : null);
  return {
    loginAt: session.createdAt,
    logoutAt: endedAt,
    endedBy: session.revokedAt ? 'signed_out' : endedAt ? 'expired' : null,
    active: !endedAt,
  };
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  async access(user: AuthenticatedUser) {
    return {
      superAdmin: await isSuperAdmin(this.prisma, this.config, user.userId),
      workspaceAdmin: user.permissions.includes(PERMISSIONS.MEMBERS_MANAGE),
      role: user.roleCode,
    };
  }

  /** Members, counts and sign-in history of the caller's own workspace. */
  async workspace(user: AuthenticatedUser) {
    const now = new Date();
    const organizationId = user.organizationId;
    const [organization, members, clients, invoices, sessions] = await Promise.all([
      this.prisma.organization.findUnique({
        where: { id: organizationId },
        select: { name: true, createdAt: true },
      }),
      this.prisma.organizationMember.findMany({
        where: { organizationId },
        orderBy: { joinedAt: 'asc' },
        select: {
          joinedAt: true,
          role: { select: { code: true } },
          user: { select: { id: true, fullName: true, email: true, status: true } },
        },
      }),
      this.prisma.client.count({ where: { organizationId } }),
      this.prisma.invoice.count({ where: { organizationId } }),
      this.prisma.session.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        take: PAGE_SIZE,
        select: {
          id: true,
          createdAt: true,
          revokedAt: true,
          expiresAt: true,
          absoluteExpiresAt: true,
          userAgent: true,
          user: { select: { fullName: true, email: true } },
        },
      }),
    ]);

    const lastLogins = await this.lastLogins(
      members.map((member) => member.user.id),
      { organizationId },
    );

    return {
      workspace: { name: organization?.name ?? '', createdAt: organization?.createdAt ?? null },
      counts: { members: members.length, clients, invoices },
      members: members.map((member) => ({
        id: member.user.id,
        fullName: member.user.fullName,
        email: member.user.email,
        status: member.user.status,
        role: member.role.code,
        joinedAt: member.joinedAt,
        lastLoginAt: lastLogins.get(member.user.id) ?? null,
      })),
      // Workspace admins see devices but not IP addresses; those stay with super admins.
      logins: sessions.map((session) => ({
        id: session.id,
        fullName: session.user.fullName,
        email: session.user.email,
        userAgent: session.userAgent,
        ...loginState(session, now),
      })),
    };
  }

  overview(user: AuthenticatedUser) {
    const now = new Date();
    return this.prisma.withPlatformAdmin(user.userId, async (tx) => {
      const [users, workspaces, clients, invoices, activeSessions, signups7, signups30, logins24h] =
        await Promise.all([
          tx.user.count(),
          tx.organization.count(),
          tx.client.count(),
          tx.invoice.count(),
          tx.session.count({
            where: { revokedAt: null, expiresAt: { gt: now }, absoluteExpiresAt: { gt: now } },
          }),
          tx.user.count({ where: { createdAt: { gte: new Date(now.getTime() - 7 * DAY_MS) } } }),
          tx.user.count({ where: { createdAt: { gte: new Date(now.getTime() - 30 * DAY_MS) } } }),
          tx.session.count({ where: { createdAt: { gte: new Date(now.getTime() - DAY_MS) } } }),
        ]);
      return { users, workspaces, clients, invoices, activeSessions, signups7, signups30, logins24h };
    });
  }

  users(user: AuthenticatedUser, search?: string) {
    const term = search?.trim().slice(0, 100);
    const where: Prisma.UserWhereInput = term
      ? {
          OR: [
            { email: { contains: term, mode: 'insensitive' } },
            { fullName: { contains: term, mode: 'insensitive' } },
          ],
        }
      : {};
    return this.prisma.withPlatformAdmin(user.userId, async (tx) => {
      const rows = await tx.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: PAGE_SIZE,
        select: {
          id: true,
          fullName: true,
          email: true,
          status: true,
          emailVerifiedAt: true,
          createdAt: true,
          memberships: {
            select: {
              role: { select: { code: true } },
              organization: { select: { name: true } },
            },
          },
        },
      });
      const lastLogins = await this.lastLogins(rows.map((row) => row.id));
      return rows.map(({ memberships, ...row }) => ({
        ...row,
        workspaces: memberships.map((membership) => ({
          name: membership.organization.name,
          role: membership.role.code,
        })),
        lastLoginAt: lastLogins.get(row.id) ?? null,
      }));
    });
  }

  logins(user: AuthenticatedUser) {
    const now = new Date();
    return this.prisma.withPlatformAdmin(user.userId, async (tx) => {
      const sessions = await tx.session.findMany({
        orderBy: { createdAt: 'desc' },
        take: PAGE_SIZE,
        select: {
          id: true,
          createdAt: true,
          revokedAt: true,
          expiresAt: true,
          absoluteExpiresAt: true,
          ipAddress: true,
          userAgent: true,
          user: { select: { fullName: true, email: true } },
          organization: { select: { name: true } },
        },
      });
      return sessions.map((session) => ({
        id: session.id,
        fullName: session.user.fullName,
        email: session.user.email,
        workspace: session.organization?.name ?? null,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
        ...loginState(session, now),
      }));
    });
  }

  workspaces(user: AuthenticatedUser) {
    return this.prisma.withPlatformAdmin(user.userId, (tx) =>
      tx.organization.findMany({
        orderBy: { createdAt: 'desc' },
        take: PAGE_SIZE,
        select: {
          id: true,
          name: true,
          createdAt: true,
          _count: { select: { memberships: true, clients: true, invoices: true } },
        },
      }),
    );
  }

  invoices(user: AuthenticatedUser) {
    return this.prisma.withPlatformAdmin(user.userId, (tx) =>
      tx.invoice.findMany({
        orderBy: { createdAt: 'desc' },
        take: PAGE_SIZE,
        select: {
          id: true,
          invoiceNumber: true,
          status: true,
          currency: true,
          totalAmount: true,
          clientName: true,
          createdAt: true,
          organization: { select: { name: true } },
        },
      }),
    );
  }

  /** Latest sign-in per user, optionally only within one workspace. */
  private async lastLogins(
    userIds: string[],
    where: Prisma.SessionWhereInput = {},
  ): Promise<Map<string, Date>> {
    if (userIds.length === 0) return new Map();
    const groups = await this.prisma.session.groupBy({
      by: ['userId'],
      where: { ...where, userId: { in: userIds } },
      _max: { createdAt: true },
    });
    return new Map(
      groups
        .filter((group) => group._max.createdAt)
        .map((group) => [group.userId, group._max.createdAt as Date]),
    );
  }
}
