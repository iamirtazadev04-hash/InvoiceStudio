jest.mock('@nestjs/common', () => {
  class HttpException extends Error {
    constructor(public response: any, public status: number) {
      super(typeof response === 'string' ? response : response?.message || 'HttpException');
    }
  }
  return {
    Injectable: () => (target: any) => target,
    NotFoundException: class NotFoundException extends HttpException {
      constructor(message = 'Not Found') {
        super(message, 404);
      }
    },
  };
});

import { NotFoundException } from '@nestjs/common';
import { NotificationStatus } from '@prisma/client';
import { NotificationsService } from './notifications.service';
import { NOTIFICATION_TYPES } from './constants/notification-types';

const mockNotification = {
  findMany: jest.fn(),
  count: jest.fn(),
  updateMany: jest.fn(),
  findFirst: jest.fn(),
  create: jest.fn(),
};

const mockPrisma = {
  notification: mockNotification,
  $transaction: jest.fn(),
};

const user = {
  userId: 'user-1',
  sessionId: 'session-1',
  organizationId: 'org-1',
  roleCode: 'OWNER',
  permissions: [],
};

const notification = {
  id: 'notification-1',
  type: NOTIFICATION_TYPES.INVOICE_PAID,
  status: NotificationStatus.UNREAD,
  payload: { invoiceId: 'invoice-1', invoiceNumber: 'INV-2026-000001' },
  createdAt: new Date('2026-11-17T10:00:00.000Z'),
  readAt: null,
};

describe('NotificationsService', () => {
  let service: NotificationsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new NotificationsService(mockPrisma as any);
  });

  describe('listForUser()', () => {
    it('returns only the authenticated user/organization notifications and unread count', async () => {
      mockPrisma.$transaction.mockResolvedValue([[notification], 1]);

      const result = await service.listForUser(user);

      expect(result).toEqual({ items: [notification], unreadCount: 1 });
      expect(mockNotification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: user.userId,
            organizationId: user.organizationId,
            type: NOTIFICATION_TYPES.INVOICE_PAID,
          },
          take: 50,
          orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        }),
      );
      expect(mockNotification.count).toHaveBeenCalledWith({
        where: {
          userId: user.userId,
          organizationId: user.organizationId,
          type: NOTIFICATION_TYPES.INVOICE_PAID,
          status: NotificationStatus.UNREAD,
        },
      });
    });

    it('returns an empty list and zero count when there are no notifications', async () => {
      mockPrisma.$transaction.mockResolvedValue([[], 0]);

      await expect(service.listForUser(user)).resolves.toEqual({
        items: [],
        unreadCount: 0,
      });
    });
  });

  describe('markRead()', () => {
    it('marks one unread notification as read and sets readAt', async () => {
      mockNotification.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.markRead(user, notification.id);

      expect(mockNotification.updateMany).toHaveBeenCalledWith({
        where: {
          id: notification.id,
          userId: user.userId,
          organizationId: user.organizationId,
          status: NotificationStatus.UNREAD,
        },
        data: { status: NotificationStatus.READ, readAt: expect.any(Date) },
      });
      expect(result).toEqual({
        id: notification.id,
        status: NotificationStatus.READ,
        readAt: expect.any(Date),
      });
    });

    it('is idempotent for an already read notification', async () => {
      const alreadyRead = { ...notification, status: NotificationStatus.READ, readAt: new Date() };
      mockNotification.updateMany.mockResolvedValue({ count: 0 });
      mockNotification.findFirst.mockResolvedValue(alreadyRead);

      await expect(service.markRead(user, notification.id)).resolves.toBe(alreadyRead);
      expect(mockNotification.findFirst).toHaveBeenCalledWith({
        where: {
          id: notification.id,
          userId: user.userId,
          organizationId: user.organizationId,
        },
        select: expect.any(Object),
      });
    });

    it('throws NotFoundException for a foreign or missing notification', async () => {
      mockNotification.updateMany.mockResolvedValue({ count: 0 });
      mockNotification.findFirst.mockResolvedValue(null);

      await expect(service.markRead(user, 'foreign-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('markAllRead()', () => {
    it('updates only unread notifications for the authenticated user/organization', async () => {
      mockNotification.updateMany.mockResolvedValue({ count: 2 });

      await expect(service.markAllRead(user)).resolves.toEqual({ updatedCount: 2 });
      expect(mockNotification.updateMany).toHaveBeenCalledWith({
        where: {
          userId: user.userId,
          organizationId: user.organizationId,
          status: NotificationStatus.UNREAD,
        },
        data: { status: NotificationStatus.READ, readAt: expect.any(Date) },
      });
    });
  });

  describe('createInvoicePaid()', () => {
    it('writes an INVOICE_PAID notification through the supplied transaction', async () => {
      const transaction = { notification: { create: jest.fn() } };

      await service.createInvoicePaid(transaction as any, {
        organizationId: user.organizationId,
        userId: user.userId,
        invoiceId: 'invoice-1',
        invoiceNumber: 'INV-2026-000001',
      });

      expect(transaction.notification.create).toHaveBeenCalledWith({
        data: {
          organizationId: user.organizationId,
          userId: user.userId,
          type: NOTIFICATION_TYPES.INVOICE_PAID,
          status: NotificationStatus.UNREAD,
          payload: { invoiceId: 'invoice-1', invoiceNumber: 'INV-2026-000001' },
        },
      });
    });
  });
});
