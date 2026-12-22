import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationStatus, Prisma } from '@prisma/client';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { PrismaService } from '../../database/prisma.service';
import { NOTIFICATION_TYPES } from './constants/notification-types';

const notificationSelect = {
  id: true,
  type: true,
  status: true,
  payload: true,
  createdAt: true,
  readAt: true,
} satisfies Prisma.NotificationSelect;

const NOTIFICATION_LIMIT = 50;

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(user: AuthenticatedUser) {
    const where: Prisma.NotificationWhereInput = {
      userId: user.userId,
      organizationId: user.organizationId,
      // Only "invoice paid" events are surfaced in the bell.
      type: NOTIFICATION_TYPES.INVOICE_PAID,
    };

    const [items, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        select: notificationSelect,
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        take: NOTIFICATION_LIMIT,
      }),
      this.prisma.notification.count({
        where: { ...where, status: NotificationStatus.UNREAD },
      }),
    ]);

    return { items, unreadCount };
  }

  async markRead(user: AuthenticatedUser, id: string) {
    const readAt = new Date();
    const result = await this.prisma.notification.updateMany({
      where: {
        id,
        userId: user.userId,
        organizationId: user.organizationId,
        status: NotificationStatus.UNREAD,
      },
      data: {
        status: NotificationStatus.READ,
        readAt,
      },
    });

    if (result.count > 0) {
      return { id, status: NotificationStatus.READ, readAt };
    }

    const existing = await this.prisma.notification.findFirst({
      where: {
        id,
        userId: user.userId,
        organizationId: user.organizationId,
      },
      select: notificationSelect,
    });

    if (!existing) {
      throw new NotFoundException('Notification not found');
    }

    return existing;
  }

  async markAllRead(user: AuthenticatedUser) {
    const result = await this.prisma.notification.updateMany({
      where: {
        userId: user.userId,
        organizationId: user.organizationId,
        status: NotificationStatus.UNREAD,
      },
      data: {
        status: NotificationStatus.READ,
        readAt: new Date(),
      },
    });

    return { updatedCount: result.count };
  }

  async createInvoicePaid(
    transaction: Prisma.TransactionClient,
    input: {
      organizationId: string;
      userId: string;
      invoiceId: string;
      invoiceNumber: string;
    },
  ) {
    await transaction.notification.create({
      data: {
        organizationId: input.organizationId,
        userId: input.userId,
        type: NOTIFICATION_TYPES.INVOICE_PAID,
        status: NotificationStatus.UNREAD,
        payload: {
          invoiceId: input.invoiceId,
          invoiceNumber: input.invoiceNumber,
        } as Prisma.InputJsonValue,
      },
    });
  }
}
