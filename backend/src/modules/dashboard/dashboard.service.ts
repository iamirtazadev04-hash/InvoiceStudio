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
  byCurrency?: Record<string, number>;
}

export interface DashboardStats {
  currency: string;
  totalReceivables: DashboardMetric;
  paidThisMonth: DashboardMetric;
  pendingInvoices: DashboardMetric;
  overdueAccounts: DashboardMetric;
  asOf: string;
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
        this.prisma.invoice.groupBy({
          by: ['currency'],
          where: {
            organizationId,
            OR: [pendingInvoiceWhere(todayStart), overdueInvoiceWhere(todayStart)],
          },
          _sum: { balanceDue: true },
          _count: { id: true },
        }),
        this.prisma.invoice.groupBy({
          by: ['currency'],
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
        this.prisma.invoice.groupBy({
          by: ['currency'],
          where: {
            organizationId,
            ...pendingInvoiceWhere(todayStart),
          },
          _sum: { balanceDue: true },
          _count: { id: true },
        }),
        this.prisma.invoice.groupBy({
          by: ['currency'],
          where: {
            organizationId,
            ...overdueInvoiceWhere(todayStart),
          },
          _sum: { balanceDue: true },
          _count: { id: true },
        }),
      ]);

    const defaultCurrency =
      settings?.defaultCurrency?.trim() ||
      organization?.defaultCurrency?.trim() ||
      'USD';
    const normalizedDefaultCurrency = defaultCurrency.toUpperCase();

    function groupedMetric(
      rows: { currency: string; _sum: { balanceDue?: Prisma.Decimal | null; totalAmount?: Prisma.Decimal | null }; _count: { id: number } }[],
      sumField: 'balanceDue' | 'totalAmount',
    ): DashboardMetric {
      const byCurrency: Record<string, number> = {};
      let totalCount = 0;
      for (const row of rows) {
        const val = row._sum[sumField]?.toNumber() ?? 0;
        byCurrency[row.currency] = (byCurrency[row.currency] ?? 0) + val;
        totalCount += row._count.id;
      }
      return {
        amount: byCurrency[normalizedDefaultCurrency] ?? 0,
        count: totalCount,
        byCurrency,
      };
    }

    return {
      currency: defaultCurrency,
      totalReceivables: groupedMetric(receivables as never, 'balanceDue'),
      paidThisMonth: groupedMetric(paid as never, 'totalAmount'),
      pendingInvoices: groupedMetric(pending as never, 'balanceDue'),
      overdueAccounts: groupedMetric(overdue as never, 'balanceDue'),
      asOf: now.toISOString(),
    };
  }
}
