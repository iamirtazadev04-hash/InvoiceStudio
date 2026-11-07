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
import { ClientsService } from './clients.service';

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
  },
  invoice: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  invoiceSequence: { upsert: jest.fn() },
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
  organization: { create: jest.fn() },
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
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('ClientsService', () => {
  let service: ClientsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ClientsService(mockPrisma as any);
  });

  // ─── list ─────────────────────────────────────────────────────────────────

  describe('list()', () => {
    it('scopes query to user.organizationId and filters deletedAt: null', async () => {
      mockPrisma.client.findMany.mockResolvedValue([]);

      await service.list(mockUser);

      expect(mockPrisma.client.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organizationId: mockUser.organizationId,
            deletedAt: null,
          }),
        }),
      );
    });

    it('adds OR filter on name/company/email when search term is provided', async () => {
      mockPrisma.client.findMany.mockResolvedValue([]);

      await service.list(mockUser, 'acme');

      const call = mockPrisma.client.findMany.mock.calls[0]?.[0] as any;
      expect(call?.where?.OR).toBeDefined();
      expect(call.where.OR).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: expect.objectContaining({ contains: 'acme' }) }),
          expect.objectContaining({ company: expect.objectContaining({ contains: 'acme' }) }),
          expect.objectContaining({ email: expect.objectContaining({ contains: 'acme' }) }),
        ]),
      );
    });

    it('does NOT add OR filter when search is an empty string', async () => {
      mockPrisma.client.findMany.mockResolvedValue([]);

      await service.list(mockUser, '   ');

      const call = mockPrisma.client.findMany.mock.calls[0]?.[0] as any;
      expect(call?.where?.OR).toBeUndefined();
    });
  });

  // ─── create ───────────────────────────────────────────────────────────────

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

  // ─── findOne ──────────────────────────────────────────────────────────────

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

  // ─── update ───────────────────────────────────────────────────────────────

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

  // ─── remove ───────────────────────────────────────────────────────────────

  describe('remove()', () => {
    it('performs a soft delete by setting deletedAt (not a hard delete)', async () => {
      const client = makeClient();
      mockPrisma.client.findFirst.mockResolvedValue(client);
      mockPrisma.client.update.mockResolvedValue({ ...client, deletedAt: new Date() });

      await service.remove(mockUser, 'client-1');

      expect(mockPrisma.client.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ deletedAt: expect.any(Date) }),
        }),
      );
      // Ensure no hard delete was called
      expect((mockPrisma.client as any).delete).toBeUndefined();
    });
  });
});
