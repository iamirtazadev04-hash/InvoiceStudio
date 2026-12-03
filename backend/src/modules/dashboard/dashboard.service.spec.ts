jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: unknown) => target,
}));

import { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../../common/guards/auth.guard';
import type { PrismaService } from '../../database/prisma.service';
import { DashboardService } from './dashboard.service';

describe('DashboardService.getStats', () => {
  const user: AuthenticatedUser = {
    userId: 'user-1',
    sessionId: 'session-1',
    organizationId: 'organization-1',
    roleCode: 'ADMIN',
    permissions: ['invoices:read'],
  };

  const prisma = {
    organization: { findUnique: jest.fn() },
    workspaceSettings: { findUnique: jest.fn() },
    invoice: { groupBy: jest.fn() },
  };
  const service = new DashboardService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns org-scoped metrics using the workspace currency', async () => {
    prisma.organization.findUnique.mockResolvedValue({ defaultCurrency: 'EUR' });
    prisma.workspaceSettings.findUnique.mockResolvedValue({ defaultCurrency: 'GBP' });
    prisma.invoice.groupBy
      .mockResolvedValueOnce([
        {
          currency: 'EUR',
          _sum: { balanceDue: new Prisma.Decimal('100.50') },
          _count: { id: 2 },
        },
        {
          currency: 'USD',
          _sum: { balanceDue: new Prisma.Decimal('20') },
          _count: { id: 1 },
        },
        {
          currency: 'GBP',
          _sum: { balanceDue: new Prisma.Decimal('5') },
          _count: { id: 1 },
        },
      ])
      .mockResolvedValueOnce([
        {
          currency: 'EUR',
          _sum: { totalAmount: new Prisma.Decimal('200') },
          _count: { id: 2 },
        },
      ])
      .mockResolvedValueOnce([
        {
          currency: 'GBP',
          _sum: { balanceDue: new Prisma.Decimal('80') },
          _count: { id: 2 },
        },
      ])
      .mockResolvedValueOnce([
        {
          currency: 'EUR',
          _sum: { balanceDue: new Prisma.Decimal('40.50') },
          _count: { id: 1 },
        },
      ]);

    const result = await service.getStats(user);

    expect(result).toEqual({
      currency: 'GBP',
      totalReceivables: {
        amount: 5,
        count: 4,
        byCurrency: { EUR: 100.5, USD: 20, GBP: 5 },
      },
      paidThisMonth: { amount: 0, count: 2, byCurrency: { EUR: 200 } },
      pendingInvoices: { amount: 80, count: 2, byCurrency: { GBP: 80 } },
      overdueAccounts: { amount: 0, count: 1, byCurrency: { EUR: 40.5 } },
      asOf: expect.any(String),
    });
    expect(prisma.organization.findUnique).toHaveBeenCalledWith({
      where: { id: user.organizationId },
      select: { defaultCurrency: true },
    });
    expect(prisma.workspaceSettings.findUnique).toHaveBeenCalledWith({
      where: { organizationId: user.organizationId },
      select: { defaultCurrency: true },
    });
    expect(prisma.invoice.groupBy).toHaveBeenCalledTimes(4);
    expect(prisma.invoice.groupBy).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        by: ['currency'],
        where: expect.objectContaining({ organizationId: user.organizationId }),
      }),
    );
    expect(prisma.invoice.groupBy).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        by: ['currency'],
        where: expect.objectContaining({
          organizationId: user.organizationId,
          OR: [
            { paidAt: { gte: expect.any(Date), lt: expect.any(Date) } },
            {
              paidAt: null,
              issuedAt: { gte: expect.any(Date), lt: expect.any(Date) },
            },
          ],
        }),
      }),
    );
  });

  it('falls back to the organization currency and zero metrics', async () => {
    prisma.organization.findUnique.mockResolvedValue({ defaultCurrency: 'EUR' });
    prisma.workspaceSettings.findUnique.mockResolvedValue(null);
    prisma.invoice.groupBy.mockResolvedValue([]);

    const result = await service.getStats(user);

    expect(result.currency).toBe('EUR');
    expect(result.totalReceivables).toEqual({ amount: 0, count: 0, byCurrency: {} });
    expect(result.paidThisMonth).toEqual({ amount: 0, count: 0, byCurrency: {} });
    expect(result.pendingInvoices).toEqual({ amount: 0, count: 0, byCurrency: {} });
    expect(result.overdueAccounts).toEqual({ amount: 0, count: 0, byCurrency: {} });
  });
});
