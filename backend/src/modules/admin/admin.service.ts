import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { AppConfig } from '../../config/configuration';
import { PrismaService } from '../../database/prisma.service';
import { isSuperAdmin } from './super-admin.guard';
import { nextReminderAt } from '../invoices/invoice-reminders.service';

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

  /** Numbers and chart series for the super admin overview. */
  stats(user: AuthenticatedUser) {
    const now = new Date();
    const since30 = new Date(now.getTime() - 30 * DAY_MS);
    const since8Weeks = new Date(now.getTime() - 56 * DAY_MS);
    return this.prisma.withPlatformAdmin(user.userId, async (tx) => {
      const [
        users,
        verified,
        workspaces,
        invoices,
        signups30,
        statusGroups,
        amountGroups,
        recentInvoices,
        recentUsers,
        topGroups,
        unverifiedOld,
      ] = await Promise.all([
        tx.user.count(),
        tx.user.count({ where: { emailVerifiedAt: { not: null } } }),
        tx.organization.count(),
        tx.invoice.count(),
        tx.user.count({ where: { createdAt: { gte: since30 } } }),
        tx.invoice.groupBy({ by: ['status'], _count: { _all: true } }),
        tx.invoice.groupBy({
          by: ['currency', 'status'],
          where: { status: { not: 'CANCELLED' } },
          _sum: { totalAmount: true },
        }),
        tx.invoice.findMany({
          where: { OR: [{ createdAt: { gte: since30 } }, { paidAt: { gte: since30 } }] },
          select: { createdAt: true, paidAt: true },
        }),
        tx.user.findMany({ where: { createdAt: { gte: since8Weeks } }, select: { createdAt: true } }),
        tx.invoice.groupBy({
          by: ['organizationId'],
          where: { status: { not: 'CANCELLED' } },
          _count: { _all: true },
          orderBy: { _count: { organizationId: 'desc' } },
          take: 5,
        }),
        tx.user.count({
          where: { emailVerifiedAt: null, createdAt: { lt: new Date(now.getTime() - 7 * DAY_MS) } },
        }),
      ]);

      const dayKey = (date: Date) => date.toISOString().slice(0, 10);
      const daily = new Map<string, { created: number; paid: number }>();
      for (let i = 29; i >= 0; i--) {
        daily.set(dayKey(new Date(now.getTime() - i * DAY_MS)), { created: 0, paid: 0 });
      }
      for (const row of recentInvoices) {
        const created = daily.get(dayKey(row.createdAt));
        if (created) created.created += 1;
        const paid = row.paidAt ? daily.get(dayKey(row.paidAt)) : undefined;
        if (paid) paid.paid += 1;
      }

      const weeks = Array.from({ length: 8 }, (_, index) => ({
        start: new Date(now.getTime() - (7 - index) * 7 * DAY_MS),
        users: 0,
      }));
      for (const row of recentUsers) {
        const age = Math.floor((now.getTime() - row.createdAt.getTime()) / (7 * DAY_MS));
        const bucket = weeks[7 - Math.min(age, 7)];
        if (bucket) bucket.users += 1;
      }

      const amounts = new Map<string, { currency: string; invoiced: number; paid: number }>();
      for (const group of amountGroups) {
        const entry = amounts.get(group.currency) ?? { currency: group.currency, invoiced: 0, paid: 0 };
        const value = Number(group._sum.totalAmount ?? 0);
        if (group.status !== 'DRAFT') entry.invoiced += value;
        if (group.status === 'PAID') entry.paid += value;
        amounts.set(group.currency, entry);
      }

      const topOrganizations = await tx.organization.findMany({
        where: { id: { in: topGroups.map((group) => group.organizationId) } },
        select: { id: true, name: true },
      });
      const nameById = new Map(topOrganizations.map((org) => [org.id, org.name]));

      return {
        users,
        verified,
        unverified: users - verified,
        unverifiedOld,
        signups30,
        workspaces,
        invoices,
        statuses: statusGroups.map((group) => ({ status: group.status, count: group._count._all })),
        amounts: [...amounts.values()].sort((a, b) => b.invoiced - a.invoiced),
        daily: [...daily.entries()].map(([date, value]) => ({ date, ...value })),
        weeklyUsers: weeks.map((week) => ({ weekStart: dayKey(week.start), users: week.users })),
        topWorkspaces: topGroups.map((group) => ({
          name: nameById.get(group.organizationId) ?? 'Workspace',
          invoices: group._count._all,
        })),
      };
    });
  }

  /** Reminder schedule and history for workspaces that turned reminders on. */
  reminders(user: AuthenticatedUser) {
    const now = new Date();
    return this.prisma.withPlatformAdmin(user.userId, async (tx) => {
      const [workspaces, open, sent] = await Promise.all([
        tx.organization.count({ where: { remindersEnabled: true } }),
        tx.invoice.findMany({
          where: {
            organization: { remindersEnabled: true },
            status: { in: ['SENT', 'VIEWED', 'OVERDUE'] },
            balanceDue: { gt: 0 },
            clientEmail: { not: null },
          },
          orderBy: { dueAt: 'asc' },
          take: 50,
          select: {
            id: true,
            invoiceNumber: true,
            clientName: true,
            dueAt: true,
            sentAt: true,
            status: true,
            lastReminderAt: true,
            reminderCount: true,
            organization: { select: { name: true } },
          },
        }),
        tx.invoice.findMany({
          where: { lastReminderAt: { not: null } },
          orderBy: { lastReminderAt: 'desc' },
          take: 30,
          select: {
            id: true,
            invoiceNumber: true,
            clientName: true,
            status: true,
            lastReminderAt: true,
            reminderCount: true,
            organization: { select: { name: true } },
          },
        }),
      ]);
      return {
        workspaces,
        scheduled: open
          .map((invoice) => {
            const next = nextReminderAt(invoice, now);
            return {
              id: invoice.id,
              invoiceNumber: invoice.invoiceNumber,
              clientName: invoice.clientName,
              workspace: invoice.organization?.name ?? null,
              dueAt: invoice.dueAt,
              kind: next.kind,
              nextAt: next.at,
              reminderCount: invoice.reminderCount,
            };
          })
          .sort((a, b) => a.nextAt.getTime() - b.nextAt.getTime()),
        sent: sent.map((invoice) => ({
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          clientName: invoice.clientName,
          workspace: invoice.organization?.name ?? null,
          status: invoice.status,
          lastReminderAt: invoice.lastReminderAt,
          reminderCount: invoice.reminderCount,
        })),
      };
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
