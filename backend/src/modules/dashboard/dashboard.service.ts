import { Injectable } from '@nestjs/common';
import { InvoiceStatus, Prisma } from '@prisma/client';
import {
  overdueInvoiceWhere,
  pendingInvoiceWhere,
  syncOverdueInvoices,
} from '../../common/constants/invoice.constants';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { PrismaService } from '../../database/prisma.service';

export interface DashboardMetric {
  amount: number;
  count: number;
}

export interface DashboardStats {
  currency: string;
  totalReceivables: DashboardMetric;
  paidThisMonth: DashboardMetric;
  pendingInvoices: DashboardMetric;
  overdueAccounts: DashboardMetric;
  asOf: string;
}

function metric(sum: Prisma.Decimal | null, count: number): DashboardMetric {
  return {
    amount: sum ? sum.toNumber() : 0,
    count,
  };
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(user: AuthenticatedUser): Promise<DashboardStats> {
    const now = new Date();
    const todayStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );
    const monthEnd = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
    );
    const organizationId = user.organizationId;
    await syncOverdueInvoices(this.prisma, organizationId, now);

    const [organization, settings, receivables, paid, pending, overdue] =
      await Promise.all([
        this.prisma.organization.findUnique({
          where: { id: organizationId },
          select: { defaultCurrency: true },
        }),
        this.prisma.workspaceSettings.findUnique({
          where: { organizationId },
          select: { defaultCurrency: true },
        }),
        this.prisma.invoice.aggregate({
          where: {
            organizationId,
            OR: [pendingInvoiceWhere(todayStart), overdueInvoiceWhere(todayStart)],
          },
          _sum: { balanceDue: true },
          _count: { id: true },
        }),
        this.prisma.invoice.aggregate({
          where: {
            organizationId,
            status: InvoiceStatus.PAID,
            OR: [
              { paidAt: { gte: monthStart, lt: monthEnd } },
              { paidAt: null, issuedAt: { gte: monthStart, lt: monthEnd } },
            ],
          },
          _sum: { totalAmount: true },
          _count: { id: true },
        }),
        this.prisma.invoice.aggregate({
          where: {
            organizationId,
            ...pendingInvoiceWhere(todayStart),
          },
          _sum: { balanceDue: true },
          _count: { id: true },
        }),
        this.prisma.invoice.aggregate({
          where: {
            organizationId,
            ...overdueInvoiceWhere(todayStart),
          },
          _sum: { balanceDue: true },
          _count: { id: true },
        }),
      ]);

    return {
      currency:
        settings?.defaultCurrency?.trim() ||
        organization?.defaultCurrency?.trim() ||
        'USD',
      totalReceivables: metric(receivables._sum.balanceDue, receivables._count.id),
      paidThisMonth: metric(paid._sum.totalAmount, paid._count.id),
      pendingInvoices: metric(pending._sum.balanceDue, pending._count.id),
      overdueAccounts: metric(overdue._sum.balanceDue, overdue._count.id),
      asOf: now.toISOString(),
    };
  }
}
