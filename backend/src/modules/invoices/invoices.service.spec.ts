import 'reflect-metadata';

jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {
    get = jest.fn();
  },
}));

// The service tests exercise invoice behavior, while UpdateInvoiceDto's real
// mapped-type metadata is covered by update-invoice.dto.spec.ts.
jest.mock('@nestjs/swagger', () => ({
  PartialType: (Base: any) => class extends Base {},
}));

jest.mock('@nestjs/common', () => {
  class HttpException extends Error {
    constructor(public response: any, public status: number) {
      super(typeof response === 'string' ? response : (response?.message || 'HttpException'));
    }
  }
  return {
    Injectable: () => (target: any) => target,
    Optional: () => () => {},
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
    ServiceUnavailableException: class ServiceUnavailableException extends HttpException {
      constructor(msg = 'Service Unavailable') { super(msg, 503); }
    },
    Logger: class Logger {
      warn = jest.fn();
      log = jest.fn();
      error = jest.fn();
    },
  };
});

import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { DiscountType, InvoiceStatus, Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { InvoicesService } from './invoices.service';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import {
  createPublicInvoiceToken,
  verifyPublicInvoiceTokenClaims,
} from './public-invoice-token';

jest.mock('firebase-admin/app', () => ({
  getApps: jest.fn(() => [{}]),
  initializeApp: jest.fn(),
}));
jest.mock('firebase-admin/auth', () => ({
  getAuth: jest.fn(() => ({ verifyIdToken: jest.fn() })),
}));

const mockPrisma: any = {
  client: {
    findMany: jest.fn(),
    create: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
  },
  invoice: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    delete: jest.fn(),
  },
  invoiceSequence: { upsert: jest.fn() },
  workspaceSettings: { findUnique: jest.fn() },
  invoiceActivityLog: { create: jest.fn() },
  invoiceItem: { deleteMany: jest.fn() },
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
  organization: { create: jest.fn(), findUnique: jest.fn() },
  organizationMember: {
    create: jest.fn(),
    findUnique: jest.fn(),
  },
  role: { upsert: jest.fn(), findUnique: jest.fn() },
  permission: { upsert: jest.fn() },
  rolePermission: { upsert: jest.fn() },
  $transaction: jest.fn(),
  withOrganization: jest.fn(
    (_organizationId: string, _userId: string | undefined, callback: (tx: any) => any) =>
      mockPrisma.$transaction((transaction: any) => callback(transaction)),
  ),
  withUser: jest.fn((_userId: string, callback: (tx: any) => any) =>
    mockPrisma.$transaction((transaction: any) => callback(transaction)),
  ),
  withPublicInvoice: jest.fn(
    (_invoiceId: string, callback: (tx: any) => any) =>
      mockPrisma.$transaction((transaction: any) => callback(transaction)),
  ),
};

const mockNotifications = {
  createInvoiceCreated: jest.fn(),
};

const mockUser = {
  userId: 'user-123',
  sessionId: 'session-123',
  organizationId: 'org-123',
  roleCode: 'OWNER',
  permissions: [],
};

function makeInvoice(overrides: Record<string, unknown> = {}) {
  return {
    id: 'inv-1',
    organizationId: 'org-123',
    publicLinkVersion: 0,
    invoiceNumber: 'INV-2024-000001',
    status: InvoiceStatus.DRAFT,
    clientId: null,
    clientName: 'Test Client',
    clientCompany: null,
    clientEmail: null,
    clientPhone: null,
    clientAddress: null,
    currency: 'USD',
    issuedAt: new Date('2024-01-01'),
    dueAt: new Date('2024-02-01'),
    subtotal: { toNumber: () => 100 },
    globalDiscount: { toNumber: () => 0 },
    globalDiscountType: DiscountType.NONE,
    globalDiscountValue: { toNumber: () => 0 },
    taxRate: { toNumber: () => 0 },
    taxAmount: { toNumber: () => 0 },
    shippingAmount: { toNumber: () => 0 },
    totalAmount: { toNumber: () => 100 },
    depositPaid: { toNumber: () => 0 },
    balanceDue: { toNumber: () => 100 },
    notes: null,
    paymentTerms: null,
    bankDetails: null,
    createdById: 'user-123',
    updatedById: null,
    paidAt: null,
    cancelledAt: null,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    items: [],
    ...overrides,
  };
}

describe('InvoicesService', () => {
  let service: InvoicesService;

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrisma.workspaceSettings.findUnique.mockResolvedValue(null);
    service = new InvoicesService(mockPrisma as any, mockNotifications as any);
    // Default transaction passthrough
    mockPrisma.$transaction.mockImplementation((cb: (tx: any) => any) => cb(mockPrisma));
  });

  // ─── list ────────────────────────────────────────────────────────────────────

  describe('list()', () => {
    it('returns only invoices scoped to user organizationId', async () => {
      const invoices = [makeInvoice()];
      mockPrisma.invoice.findMany.mockResolvedValue(invoices);

      const result = await service.list(mockUser);

      expect(mockPrisma.invoice.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { organizationId: mockUser.organizationId },
        }),
      );
      expect(result).toBe(invoices);
    });
  });

  // ─── findOne ─────────────────────────────────────────────────────────────────

  describe('findOne()', () => {
    it('returns invoice when found in same org', async () => {
      const invoice = makeInvoice();
      mockPrisma.invoice.findFirst.mockResolvedValue(invoice);

      const result = await service.findOne(mockUser, 'inv-1');

      expect(mockPrisma.invoice.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'inv-1', organizationId: mockUser.organizationId },
        }),
      );
      expect(result).toBe(invoice);
    });

    it('throws NotFoundException when invoice belongs to different org', async () => {
      mockPrisma.invoice.findFirst.mockResolvedValue(null);

      await expect(service.findOne(mockUser, 'other-inv')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findPublicByToken()', () => {
    const invoiceId = '123e4567-e89b-42d3-a456-426614174000';
    const secret = 'a'.repeat(32);

    it('selects totalAmount and maps it to lineTotal for the public response', async () => {
      const publicService = new InvoicesService(
        mockPrisma as any,
        mockNotifications as any,
        undefined,
        { publicInvoiceTokenSecret: secret } as any,
      );
      const lineTotal = new Prisma.Decimal(100);
      mockPrisma.invoice.findUnique.mockResolvedValue(
        makeInvoice({
          id: invoiceId,
          status: InvoiceStatus.SENT,
          items: [
            {
              position: 1,
              description: 'Service',
              quantity: new Prisma.Decimal(1),
              unitPrice: new Prisma.Decimal(100),
              discountType: DiscountType.NONE,
              discountValue: new Prisma.Decimal(0),
              taxRate: new Prisma.Decimal(0),
              totalAmount: lineTotal,
            },
          ],
        }),
      );

      const token = createPublicInvoiceToken(invoiceId, secret, 3600);
      const result = await publicService.findPublicByToken(token);
      const item = result.items[0]!;

      expect(result).not.toHaveProperty('organizationId');
      expect(item.lineTotal).toBe(lineTotal);
      expect(item).not.toHaveProperty('totalAmount');

      const select = mockPrisma.invoice.findUnique.mock.calls[0][0].select;
      expect(select.items.select).toMatchObject({ totalAmount: true });
      expect(select.items.select).not.toHaveProperty('lineTotal');
    });

    it('does not mark an invoice as viewed during a public GET', async () => {
      const publicService = new InvoicesService(
        mockPrisma as any,
        mockNotifications as any,
        undefined,
        { publicInvoiceTokenSecret: secret } as any,
      );
      mockPrisma.invoice.findUnique.mockResolvedValue(
        makeInvoice({ id: invoiceId, status: InvoiceStatus.SENT }),
      );
      mockPrisma.invoice.update.mockResolvedValue({});

      const token = createPublicInvoiceToken(invoiceId, secret, 3600);
      const result = await publicService.findPublicByToken(token);

      expect(mockPrisma.invoice.update).not.toHaveBeenCalled();
      expect(result.status).toBe(InvoiceStatus.SENT);
    });

    it.each([InvoiceStatus.DRAFT, InvoiceStatus.CANCELLED])(
      'does not serve a %s invoice publicly',
      async (status) => {
        const publicService = new InvoicesService(
          mockPrisma as any,
          mockNotifications as any,
          undefined,
          { publicInvoiceTokenSecret: secret } as any,
        );
        mockPrisma.invoice.findUnique.mockResolvedValue(
          makeInvoice({ id: invoiceId, status }),
        );

        const token = createPublicInvoiceToken(invoiceId, secret, 3600);
        await expect(publicService.findPublicByToken(token)).rejects.toThrow(
          NotFoundException,
        );
      },
    );

    it('rejects a public token after its invoice link version is rotated', async () => {
      const publicService = new InvoicesService(
        mockPrisma as any,
        mockNotifications as any,
        undefined,
        { publicInvoiceTokenSecret: secret } as any,
      );
      mockPrisma.invoice.findUnique.mockResolvedValue(
        makeInvoice({ id: invoiceId, status: InvoiceStatus.SENT, publicLinkVersion: 2 }),
      );

      const oldToken = createPublicInvoiceToken(invoiceId, secret, 3600, Date.now(), 1);
      await expect(publicService.findPublicByToken(oldToken)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('public link lifecycle', () => {
    it('rotates a SENT invoice link version when issuing a link', async () => {
      const invoiceId = '123e4567-e89b-42d3-a456-426614174000';
      const publicService = new InvoicesService(
        mockPrisma as any,
        mockNotifications as any,
        undefined,
        {
          publicInvoiceTokenSecret: 'a'.repeat(32),
          publicInvoiceTokenTtlSeconds: 3600,
          appPublicUrl: 'https://invoice.example',
        } as any,
      );
      mockPrisma.invoice.findFirst.mockResolvedValue({
        status: InvoiceStatus.SENT,
      });
      mockPrisma.invoice.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.invoice.findUnique.mockResolvedValue({ publicLinkVersion: 1 });

      const link = await publicService.getPublicLink(mockUser, invoiceId);

      expect(mockPrisma.invoice.updateMany).toHaveBeenCalledWith({
        where: {
          id: invoiceId,
          organizationId: mockUser.organizationId,
          status: { notIn: [InvoiceStatus.DRAFT, InvoiceStatus.CANCELLED] },
        },
        data: { publicLinkVersion: { increment: 1 } },
      });
      expect(link.publicUrl).toContain(link.token);
      expect(
        verifyPublicInvoiceTokenClaims(link.token, 'a'.repeat(32)),
      ).toMatchObject({ invoiceId, linkVersion: 1 });
    });

    it('rejects link creation for DRAFT invoices', async () => {
      const publicService = new InvoicesService(
        mockPrisma as any,
        mockNotifications as any,
        undefined,
        { publicInvoiceTokenSecret: 'a'.repeat(32) } as any,
      );
      mockPrisma.invoice.findFirst.mockResolvedValue({ status: InvoiceStatus.DRAFT });

      await expect(publicService.getPublicLink(mockUser, 'inv-1')).rejects.toThrow(
        BadRequestException,
      );
      expect(mockPrisma.invoice.updateMany).not.toHaveBeenCalled();
    });

    it('revokes existing public links by incrementing the invoice link version', async () => {
      mockPrisma.invoice.updateMany.mockResolvedValue({ count: 1 });

      await service.revokePublicLink(mockUser, 'inv-1');

      expect(mockPrisma.invoice.updateMany).toHaveBeenCalledWith({
        where: { id: 'inv-1', organizationId: mockUser.organizationId },
        data: { publicLinkVersion: { increment: 1 } },
      });
    });

    it('rotates prior links before forwarding and sends the new version', async () => {
      const mail = { sendEmail: jest.fn().mockResolvedValue(undefined) };
      const publicService = new InvoicesService(
        mockPrisma as any,
        mockNotifications as any,
        mail as any,
        {
          publicInvoiceTokenSecret: 'a'.repeat(32),
          publicInvoiceTokenTtlSeconds: 3600,
          appPublicUrl: 'https://invoice.example',
        } as any,
      );
      const invoice = makeInvoice({
        id: '123e4567-e89b-42d3-a456-426614174000',
        status: InvoiceStatus.SENT,
        clientEmail: 'client@example.com',
      });
      mockPrisma.invoice.findFirst.mockResolvedValue(invoice);
      mockPrisma.invoice.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.invoice.findUnique.mockResolvedValue({ publicLinkVersion: 1 });
      mockPrisma.invoice.update.mockResolvedValue(invoice);

      const result = await publicService.forwardInvoice(mockUser, invoice.id, {});

      expect(mockPrisma.invoice.updateMany).toHaveBeenCalledWith({
        where: {
          id: invoice.id,
          organizationId: mockUser.organizationId,
          status: { not: InvoiceStatus.CANCELLED },
        },
        data: { publicLinkVersion: { increment: 1 } },
      });
      expect(
        verifyPublicInvoiceTokenClaims(
          result.publicUrl.split('/').pop()!,
          'a'.repeat(32),
        ),
      ).toMatchObject({ invoiceId: invoice.id, linkVersion: 1 });
      expect(mail.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'client@example.com' }),
      );
    });
  });

  describe('mergeDraft()', () => {
    it('applies edited issue and due dates from the frontend DTO fields', () => {
      const current = makeInvoice();
      const issueDate = '2024-01-15T00:00:00.000Z';
      const dueDate = '2024-02-15T00:00:00.000Z';

      const result = (service as any).mergeDraft(current, { issueDate, dueDate });

      expect(result.issueDate).toBe(issueDate);
      expect(result.dueDate).toBe(dueDate);
      expect(result.issuedAt).toBe(issueDate);
      expect(result.dueAt).toBe(dueDate);
    });

    it('updates draft branding and global discount fields', () => {
      const result = (service as any).mergeDraft(makeInvoice(), {
        templateKey: 'bold',
        fontKey: 'editorial',
        accentColor: '#abcdef',
        globalDiscountType: DiscountType.FIXED,
        globalDiscountValue: 25,
      });

      expect(result).toEqual(expect.objectContaining({
        templateKey: 'bold',
        fontKey: 'editorial',
        accentColor: '#abcdef',
        globalDiscountType: DiscountType.FIXED,
        globalDiscountValue: 25,
      }));
    });
  });

  describe('getNextInvoiceNumber()', () => {
    it('uses the workspace prefix and current UTC year', async () => {
      const year = new Date().getUTCFullYear();
      mockPrisma.workspaceSettings.findUnique.mockResolvedValue({ invoicePrefix: 'ACME-' });
      mockPrisma.invoice.findMany.mockResolvedValue([
        { invoiceNumber: `ACME-${year}-000008` },
        { invoiceNumber: `ACME-${year}-000011` },
        { invoiceNumber: `ACME-${year - 1}-000099` },
        { invoiceNumber: `OTHER-${year}-000099` },
      ]);

      await expect(service.getNextInvoiceNumber(mockUser)).resolves.toEqual({
        nextInvoiceNumber: `ACME-${year}-000012`,
      });
    });
  });

  // ─── create ──────────────────────────────────────────────────────────────────

  describe('create()', () => {
    const baseDto = {
      clientName: 'Test Client',
      currency: 'USD',
      issuedAt: '2024-01-01T00:00:00.000Z',
      dueAt: '2024-02-01T00:00:00.000Z',
      items: [{ description: 'Service', quantity: 1, unitPrice: 100 }],
    };

    it('generates invoice number INV-{YEAR}-{000001} and writes activity log', async () => {
      mockPrisma.client.findFirst.mockResolvedValue(null);
      mockPrisma.invoiceSequence.upsert.mockResolvedValue({ nextValue: 1 });
      const createdInvoice = makeInvoice({ invoiceNumber: 'INV-2024-000001' });
      mockPrisma.invoice.create.mockResolvedValue(createdInvoice);
      mockPrisma.invoiceActivityLog.create.mockResolvedValue({});

      const result = await service.create(mockUser, baseDto as any);

      expect(mockPrisma.invoiceSequence.upsert).toHaveBeenCalled();
      expect(mockPrisma.invoice.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            invoiceNumber: 'INV-2024-000001',
            organizationId: mockUser.organizationId,
            createdById: mockUser.userId,
          }),
        }),
      );
      expect(mockPrisma.invoiceActivityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'INVOICE_CREATED' }),
        }),
      );
      expect(mockNotifications.createInvoiceCreated).toHaveBeenCalledWith(
        mockPrisma,
        {
          organizationId: mockUser.organizationId,
          userId: mockUser.userId,
          invoiceId: createdInvoice.id,
          invoiceNumber: 'INV-2024-000001',
        },
      );
      expect(result).toBe(createdInvoice);
    });

    it('uses the configured prefix and persists branding and discount values', async () => {
      mockPrisma.client.findFirst.mockResolvedValue(null);
      mockPrisma.workspaceSettings.findUnique.mockResolvedValue({ invoicePrefix: 'ACME' });
      mockPrisma.invoiceSequence.upsert.mockResolvedValue({ nextValue: 7 });
      mockPrisma.invoice.create.mockResolvedValue(makeInvoice());
      mockPrisma.invoiceActivityLog.create.mockResolvedValue({});

      await service.create(mockUser, {
        ...baseDto,
        templateKey: 'minimal',
        fontKey: 'editorial',
        accentColor: '#abcdef',
        globalDiscountType: DiscountType.PERCENTAGE,
        globalDiscountValue: 10,
      } as any);

      expect(mockPrisma.invoice.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            invoiceNumber: 'ACME-2024-000007',
            templateKey: 'minimal',
            fontKey: 'editorial',
            accentColor: '#abcdef',
            globalDiscountType: DiscountType.PERCENTAGE,
            globalDiscountValue: expect.anything(),
          }),
        }),
      );
    });

    it('applies workspace currency, fractional tax rate, and notes defaults', async () => {
      mockPrisma.client.findFirst.mockResolvedValue(null);
      mockPrisma.workspaceSettings.findUnique.mockResolvedValue({
        invoicePrefix: null,
        defaultCurrency: 'EUR',
        defaultTaxRate: new Prisma.Decimal('0.2'),
        defaultNotes: 'Thank you for your business',
      });
      mockPrisma.invoiceSequence.upsert.mockResolvedValue({ nextValue: 1 });
      mockPrisma.invoice.create.mockResolvedValue(makeInvoice());
      mockPrisma.invoiceActivityLog.create.mockResolvedValue({});

      await service.create(mockUser, {
        ...baseDto,
        currency: undefined,
        notes: undefined,
      } as any);

      expect(mockPrisma.invoice.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            currency: 'EUR',
            taxAmount: expect.anything(),
            totalAmount: expect.anything(),
            notes: 'Thank you for your business',
          }),
        }),
      );
      const createdData = mockPrisma.invoice.create.mock.calls[0][0].data;
      expect(createdData.taxRate.toNumber()).toBe(0.2);
      expect(createdData.totalAmount.toNumber()).toBe(120);
    });

    it('propagates notification failures so the invoice transaction fails', async () => {
      mockPrisma.client.findFirst.mockResolvedValue(null);
      mockPrisma.invoiceSequence.upsert.mockResolvedValue({ nextValue: 1 });
      mockPrisma.invoice.create.mockResolvedValue(makeInvoice());
      mockNotifications.createInvoiceCreated.mockRejectedValue(new Error('notification failed'));

      await expect(service.create(mockUser, baseDto as any)).rejects.toThrow('notification failed');
    });

    it('throws NotFoundException when clientId not found in same org', async () => {
      mockPrisma.client.findFirst.mockResolvedValue(null);

      const dto = { ...baseDto, clientId: 'unknown-client-uuid', clientName: undefined };
      await expect(service.create(mockUser, dto as any)).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when dueAt < issuedAt', async () => {
      mockPrisma.client.findFirst.mockResolvedValue(null);

      const dto = {
        ...baseDto,
        issuedAt: '2024-02-01T00:00:00.000Z',
        dueAt: '2024-01-01T00:00:00.000Z',
      };
      await expect(service.create(mockUser, dto as any)).rejects.toMatchObject({
        response: {
          message: 'Please correct the invoice dates.',
          fieldErrors: { dueDate: 'Due date must be after issue date.' },
        },
      });
    });

    it('throws ConflictException when invoiceNumber already exists', async () => {
      mockPrisma.client.findFirst.mockResolvedValue(null);
      mockPrisma.invoice.findFirst.mockResolvedValue(makeInvoice({ invoiceNumber: 'INV-0001' }));

      const dto = {
        ...baseDto,
        invoiceNumber: 'INV-0001',
      };
      await expect(service.create(mockUser, dto as any)).rejects.toThrow(ConflictException);
    });

    it('returns the next workspace prefix and current year sequence', async () => {
      const year = new Date().getUTCFullYear();
      mockPrisma.workspaceSettings.findUnique.mockResolvedValue({ invoicePrefix: null });
      mockPrisma.invoice.findMany.mockResolvedValue([
        { invoiceNumber: `INV-${year}-000001` },
        { invoiceNumber: `INV-${year}-000002` },
      ]);

      const res = await service.getNextInvoiceNumber(mockUser);
      expect(res).toEqual({ nextInvoiceNumber: `INV-${year}-000003` });
    });

    it('throws BadRequestException when deposit exceeds total', async () => {
      mockPrisma.client.findFirst.mockResolvedValue(null);

      const dto = {
        ...baseDto,
        templateKey: 'bold',
        depositPaid: 999999,
      };
      await expect(service.create(mockUser, dto as any)).rejects.toMatchObject({
        response: {
          message: 'Please correct the highlighted invoice fields.',
          fieldErrors: { depositPaid: 'depositPaid cannot exceed the invoice total' },
        },
      });
    });
  });

  // ─── updateDraft ─────────────────────────────────────────────────────────────

  describe('updateDraft()', () => {
    it('successfully updates a DRAFT invoice', async () => {
      const draft = makeInvoice({ status: InvoiceStatus.DRAFT });
      mockPrisma.invoice.findFirst.mockResolvedValue(draft);
      mockPrisma.client.findFirst.mockResolvedValue(null);
      mockPrisma.invoiceItem.deleteMany.mockResolvedValue({});
      const updatedInvoice = makeInvoice({ clientName: 'Updated Client' });
      mockPrisma.invoice.update.mockResolvedValue(updatedInvoice);
      mockPrisma.invoiceActivityLog.create.mockResolvedValue({});

      const dto = {
        clientName: 'Updated Client',
        currency: 'USD',
        dueAt: '2024-02-01T00:00:00.000Z',
        items: [{ description: 'Service', quantity: 1, unitPrice: 100 }],
      };

      const result = await service.updateDraft(mockUser, 'inv-1', dto as any);
      expect(result).toBe(updatedInvoice);
    });

    it('preserves a non-USD draft currency when the DTO omits currency', async () => {
      const draft = makeInvoice({ status: InvoiceStatus.DRAFT, currency: 'EUR' });
      mockPrisma.invoice.findFirst.mockResolvedValue(draft);
      mockPrisma.client.findFirst.mockResolvedValue(null);
      mockPrisma.invoiceItem.deleteMany.mockResolvedValue({});
      mockPrisma.invoice.update.mockResolvedValue(
        makeInvoice({ status: InvoiceStatus.DRAFT, currency: 'EUR' }),
      );
      mockPrisma.invoiceActivityLog.create.mockResolvedValue({});

      const dto = plainToInstance(UpdateInvoiceDto, {
        items: [{ description: 'Service', quantity: 1, unitPrice: 100 }],
      });
      expect(dto.currency).toBeUndefined();

      await service.updateDraft(mockUser, 'inv-1', dto);

      expect(mockPrisma.invoice.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ currency: 'EUR' }),
        }),
      );
    });

    it('throws BadRequestException when invoice status is SENT', async () => {
      const sentInvoice = makeInvoice({ status: InvoiceStatus.SENT });
      mockPrisma.invoice.findFirst.mockResolvedValue(sentInvoice);

      await expect(
        service.updateDraft(mockUser, 'inv-1', {} as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── updateStatus ─────────────────────────────────────────────────────────────

  describe('updateStatus()', () => {
    it('allows DRAFT→PAID transition', async () => {
      const draft = makeInvoice({ status: InvoiceStatus.DRAFT });
      mockPrisma.invoice.findFirst.mockResolvedValue(draft);
      const paidInvoice = makeInvoice({ status: InvoiceStatus.PAID });
      mockPrisma.invoice.update.mockResolvedValue(paidInvoice);
      mockPrisma.invoiceActivityLog.create.mockResolvedValue({});

      const result = await service.updateStatus(mockUser, 'inv-1', InvoiceStatus.PAID);
      expect(result).toBe(paidInvoice);
    });

    it('allows DRAFT→CANCELLED transition', async () => {
      const draft = makeInvoice({ status: InvoiceStatus.DRAFT });
      mockPrisma.invoice.findFirst.mockResolvedValue(draft);
      const cancelledInvoice = makeInvoice({ status: InvoiceStatus.CANCELLED });
      mockPrisma.invoice.update.mockResolvedValue(cancelledInvoice);
      mockPrisma.invoiceActivityLog.create.mockResolvedValue({});

      const result = await service.updateStatus(mockUser, 'inv-1', InvoiceStatus.CANCELLED);
      expect(result).toBe(cancelledInvoice);
    });

    it('blocks PAID→CANCELLED transition (terminal state)', async () => {
      const paid = makeInvoice({ status: InvoiceStatus.PAID });
      mockPrisma.invoice.findFirst.mockResolvedValue(paid);

      await expect(
        service.updateStatus(mockUser, 'inv-1', InvoiceStatus.CANCELLED),
      ).rejects.toThrow(BadRequestException);
    });

    it('allows DRAFT→SENT transition', async () => {
      const draft = makeInvoice({ status: InvoiceStatus.DRAFT });
      mockPrisma.invoice.findFirst.mockResolvedValue(draft);
      const sentInvoice = makeInvoice({ status: InvoiceStatus.SENT });
      mockPrisma.invoice.update.mockResolvedValue(sentInvoice);
      mockPrisma.invoiceActivityLog.create.mockResolvedValue({});

      const result = await service.updateStatus(mockUser, 'inv-1', InvoiceStatus.SENT);
      expect(result).toBe(sentInvoice);
    });
  });

  // ─── removeDraft ─────────────────────────────────────────────────────────────

  describe('removeDraft()', () => {
    it('deletes a DRAFT invoice', async () => {
      const draft = makeInvoice({ status: InvoiceStatus.DRAFT });
      mockPrisma.invoice.findFirst.mockResolvedValue(draft);
      mockPrisma.invoiceActivityLog.create.mockResolvedValue({});
      mockPrisma.invoice.delete.mockResolvedValue(draft);

      await service.removeDraft(mockUser, 'inv-1');

      expect(mockPrisma.invoice.delete).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'inv-1', organizationId: mockUser.organizationId },
        }),
      );
    });

    it('throws BadRequestException when invoice is SENT', async () => {
      const sent = makeInvoice({ status: InvoiceStatus.SENT });
      mockPrisma.invoice.findFirst.mockResolvedValue(sent);

      await expect(service.removeDraft(mockUser, 'inv-1')).rejects.toThrow(BadRequestException);
    });
  });
});
