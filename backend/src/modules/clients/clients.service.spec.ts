import 'reflect-metadata';

jest.mock('@nestjs/common', () => {
  class HttpException extends Error {
    constructor(public response: any, public status: number) {
      super(typeof response === 'string' ? response : (response?.message || 'HttpException'));
    }
  }
  return {
    Injectable: () => (target: any) => target,
    NotFoundException: class NotFoundException extends HttpException {
      constructor(msg = 'Not Found') { super(msg, 404); }
    },
    BadRequestException: class BadRequestException extends HttpException {
      constructor(msg = 'Bad Request') { super(msg, 400); }
    },
    ConflictException: class ConflictException extends HttpException {
      constructor(msg = 'Conflict') { super(msg, 409); }
    },
    UnauthorizedException: class UnauthorizedException extends HttpException {
      constructor(msg = 'Unauthorized') { super(msg, 401); }
    },
    Logger: class Logger {
      warn = jest.fn();
      log = jest.fn();
      error = jest.fn();
    },
  };
});

import { NotFoundException } from '@nestjs/common';
import { InvoiceStatus, Prisma } from '@prisma/client';
import { ClientsService } from './clients.service';
import { ClientStatusFilter } from './dto/list-clients.query.dto';

jest.mock('firebase-admin/app', () => ({
  getApps: jest.fn(() => [{}]),
  initializeApp: jest.fn(),
}));
jest.mock('firebase-admin/auth', () => ({
  getAuth: jest.fn(() => ({ verifyIdToken: jest.fn() })),
}));

const mockPrisma = {
  client: {
    findMany: jest.fn(),
    create: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    count: jest.fn(),
  },
  invoice: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    aggregate: jest.fn(),
  },
  invoiceSequence: { upsert: jest.fn() },
  invoiceActivityLog: { create: jest.fn() },
  invoiceItem: { deleteMany: jest.fn() },
  workspaceSettings: { findUnique: jest.fn() },
  organization: { findUnique: jest.fn() },
  session: {
    findUnique: jest.fn(),
    updateMany: jest.fn(),
    create: jest.fn(),
  },
  user: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
  organizationMember: { create: jest.fn(), findUnique: jest.fn() },
  role: { upsert: jest.fn(), findUnique: jest.fn() },
  permission: { upsert: jest.fn() },
  rolePermission: { upsert: jest.fn() },
  $transaction: jest.fn(),
};

const mockUser = {
  userId: 'user-123',
  sessionId: 'session-123',
  organizationId: 'org-123',
  roleCode: 'OWNER',
  permissions: [],
};

const makeClient = (overrides: Record<string, unknown> = {}) => ({
  id: 'client-1',
  organizationId: 'org-123',
  name: 'Acme Corp',
  company: 'Acme',
  email: 'acme@example.com',
  phone: null,
  address: null,
  currency: 'USD',
  taxId: null,
  notes: null,
  invoices: [],
  deletedAt: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  ...overrides,
});

const emptyAggregate = { _sum: { totalAmount: null, balanceDue: null } };

describe('ClientsService', () => {
  let service: ClientsService;

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrisma.client.findMany.mockResolvedValue([]);
    mockPrisma.client.count.mockResolvedValue(0);
    mockPrisma.invoice.aggregate.mockResolvedValue(emptyAggregate);
    mockPrisma.workspaceSettings.findUnique.mockResolvedValue(null);
    mockPrisma.organization.findUnique.mockResolvedValue(null);
    service = new ClientsService(mockPrisma as any);
  });

  describe('list()', () => {
    it('scopes query to user.organizationId, excludes soft-deleted clients and paginates', async () => {
      await service.list(mockUser);

      expect(mockPrisma.client.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organizationId: mockUser.organizationId,
            deletedAt: null,
          }),
          orderBy: { name: 'asc' },
          skip: 0,
          take: 10,
        }),
      );
    });

    it('adds OR filter on name/company/email when search term is provided', async () => {
      await service.list(mockUser, { search: 'acme' });

      const call = mockPrisma.client.findMany.mock.calls[0]?.[0] as any;
      expect(call?.where?.OR).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: expect.objectContaining({ contains: 'acme' }) }),
          expect.objectContaining({ company: expect.objectContaining({ contains: 'acme' }) }),
          expect.objectContaining({ email: expect.objectContaining({ contains: 'acme' }) }),
        ]),
      );
    });

    it('does NOT add OR filter when search is blank', async () => {
      await service.list(mockUser, { search: '   ' });

      const call = mockPrisma.client.findMany.mock.calls[0]?.[0] as any;
      expect(call?.where?.OR).toBeUndefined();
    });

    it('filters OVERDUE clients by unpaid invoices with a dueAt in the past', async () => {
      await service.list(mockUser, { status: ClientStatusFilter.OVERDUE });

      const call = mockPrisma.client.findMany.mock.calls[0]?.[0] as any;
      const some = call?.where?.invoices?.some;
      expect(some?.organizationId).toBe(mockUser.organizationId);
      expect(some?.dueAt).toEqual({ lt: expect.any(Date) });
      expect(some?.status?.in).toEqual([
        InvoiceStatus.SENT,
        InvoiceStatus.VIEWED,
        InvoiceStatus.OVERDUE,
      ]);
    });

    it('filters ACTIVE clients as having invoices but no overdue invoice', async () => {
      await service.list(mockUser, { status: ClientStatusFilter.ACTIVE });

      const call = mockPrisma.client.findMany.mock.calls[0]?.[0] as any;
      expect(call?.where?.invoices?.some).toEqual({ organizationId: mockUser.organizationId });
      expect(call?.where?.invoices?.none?.dueAt).toEqual({ lt: expect.any(Date) });
    });

    it('filters NO_INVOICES clients by an empty invoice relation', async () => {
      await service.list(mockUser, { status: ClientStatusFilter.NO_INVOICES });

      const call = mockPrisma.client.findMany.mock.calls[0]?.[0] as any;
      expect(call?.where?.invoices?.none).toEqual({ organizationId: mockUser.organizationId });
    });

    it('derives row status and amounts from invoices', async () => {
      const now = Date.now();
      mockPrisma.client.findMany.mockResolvedValue([
        makeClient({
          invoices: [
            {
              status: InvoiceStatus.SENT,
              dueAt: new Date(now - 86_400_000),
              issuedAt: new Date('2026-02-01T00:00:00.000Z'),
              totalAmount: new Prisma.Decimal('100'),
              balanceDue: new Prisma.Decimal('40'),
            },
            {
              status: InvoiceStatus.PAID,
              dueAt: new Date(now + 86_400_000),
              issuedAt: new Date('2026-03-01T00:00:00.000Z'),
              totalAmount: new Prisma.Decimal('200'),
              balanceDue: new Prisma.Decimal('0'),
            },
          ],
        }),
      ]);

      const result = await service.list(mockUser);
      const item = result.items[0]!;

      expect(item.status).toBe(ClientStatusFilter.OVERDUE);
      expect(item.invoiceCount).toBe(2);
      expect(item.totalBilled).toBe(300);
      expect(item.outstanding).toBe(40);
      expect(item.lastInvoiceAt).toBe('2026-03-01T00:00:00.000Z');
    });

    it('returns workspace-wide summary using settings currency', async () => {
      mockPrisma.client.count
        .mockResolvedValueOnce(4)
        .mockResolvedValueOnce(9)
        .mockResolvedValueOnce(2);
      mockPrisma.invoice.aggregate
        .mockResolvedValueOnce({ _sum: { totalAmount: new Prisma.Decimal('1200') } })
        .mockResolvedValueOnce({ _sum: { balanceDue: new Prisma.Decimal('325.5') } });
      mockPrisma.workspaceSettings.findUnique.mockResolvedValue({ defaultCurrency: 'GBP' });

      const result = await service.list(mockUser);

      expect(result.summary).toEqual({
        totalClients: 9,
        totalBilled: 1200,
        outstanding: 325.5,
        overdueClients: 2,
        currency: 'GBP',
      });
      expect(result.total).toBe(4);
      expect(result.page).toBe(1);
      expect(result.pageSize).toBe(10);
    });
  });

  describe('create()', () => {
    it('injects organizationId from authenticated user (never trusts client-supplied org)', async () => {
      const created = makeClient();
      mockPrisma.client.create.mockResolvedValue(created);

      const dto = {
        name: 'Acme Corp',
        organizationId: 'attacker-org',
      } as any;

      await service.create(mockUser, dto);

      expect(mockPrisma.client.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            organizationId: mockUser.organizationId,
          }),
        }),
      );
    });
  });

  describe('findOne()', () => {
    it('returns client when found in same org', async () => {
      const client = makeClient();
      mockPrisma.client.findFirst.mockResolvedValue(client);

      const result = await service.findOne(mockUser, 'client-1');
      expect(result).toBe(client);
    });

    it('throws NotFoundException when client belongs to different org', async () => {
      mockPrisma.client.findFirst.mockResolvedValue(null);

      await expect(service.findOne(mockUser, 'other-client')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update()', () => {
    it('calls findOne first (tenant isolation enforced)', async () => {
      const client = makeClient();
      mockPrisma.client.findFirst.mockResolvedValue(client);
      mockPrisma.client.update.mockResolvedValue({ ...client, name: 'New Name' });

      const findOneSpy = jest.spyOn(service, 'findOne');

      await service.update(mockUser, 'client-1', { name: 'New Name' });

      expect(findOneSpy).toHaveBeenCalledWith(mockUser, 'client-1');
    });

    it('throws NotFoundException when client not found before updating', async () => {
      mockPrisma.client.findFirst.mockResolvedValue(null);

      await expect(service.update(mockUser, 'missing', { name: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove()', () => {
    it('performs a soft delete by setting deletedAt (not a hard delete)', async () => {
      const client = makeClient();
      mockPrisma.client.findFirst.mockResolvedValue(client);
      mockPrisma.client.updateMany.mockResolvedValue({ count: 1 });

      await service.remove(mockUser, 'client-1');

      expect(mockPrisma.client.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'client-1',
            organizationId: mockUser.organizationId,
            deletedAt: null,
          }),
          data: expect.objectContaining({ deletedAt: expect.any(Date) }),
        }),
      );
      expect((mockPrisma.client as any).delete).toBeUndefined();
    });
  });
});
