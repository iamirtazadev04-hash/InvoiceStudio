import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DiscountType, InvoiceStatus, Prisma } from '@prisma/client';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { calculateInvoice, InvoiceCalculationError } from './invoice-calculator';

const invoiceInclude = {
  items: { orderBy: { position: 'asc' as const } },
} satisfies Prisma.InvoiceInclude;

const allowedTransitions: Record<InvoiceStatus, InvoiceStatus[]> = {
  DRAFT: [InvoiceStatus.SENT, InvoiceStatus.CANCELLED],
  SENT: [
    InvoiceStatus.VIEWED,
    InvoiceStatus.PAID,
    InvoiceStatus.OVERDUE,
    InvoiceStatus.CANCELLED,
  ],
  VIEWED: [
    InvoiceStatus.PAID,
    InvoiceStatus.OVERDUE,
    InvoiceStatus.CANCELLED,
  ],
  PAID: [],
  OVERDUE: [InvoiceStatus.PAID, InvoiceStatus.CANCELLED],
  CANCELLED: [],
};

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  list(user: AuthenticatedUser) {
    return this.prisma.invoice.findMany({
      where: { organizationId: user.organizationId },
      include: invoiceInclude,
      orderBy: [{ issuedAt: 'desc' }, { createdAt: 'desc' }],
      take: 100,
    });
  }

  async findOne(user: AuthenticatedUser, id: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, organizationId: user.organizationId },
      include: invoiceInclude,
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }

  async getNextInvoiceNumber(user: AuthenticatedUser): Promise<{ nextInvoiceNumber: string }> {
    const invoices = await this.prisma.invoice.findMany({
      where: { organizationId: user.organizationId },
      select: { invoiceNumber: true },
    });

    let maxNum = 0;
    const regex = /^INV-(\d+)$/i;

    for (const inv of invoices) {
      const match = inv.invoiceNumber.match(regex);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxNum) {
          maxNum = num;
        }
      }
    }

    const nextVal = maxNum + 1;
    const nextInvoiceNumber = `INV-${String(nextVal).padStart(4, '0')}`;
    return { nextInvoiceNumber };
  }

  async create(user: AuthenticatedUser, dto: CreateInvoiceDto) {
    const rawIssue = dto.issueDate || dto.issuedAt;
    const rawDue = dto.dueDate || dto.dueAt;
    const issuedAt = rawIssue ? new Date(rawIssue) : new Date();
    const dueAt = rawDue ? new Date(rawDue) : new Date();

    if (dueAt < issuedAt) {
      throw new BadRequestException('Due date must be after issue date');
    }

    const prepared = await this.prepare(user, dto);

    const invoiceNumber = (dto.invoiceNumber || '').trim();
    if (invoiceNumber) {
      const existing = await this.prisma.invoice.findFirst({
        where: {
          OR: [
            { invoiceNumber },
            { organizationId: user.organizationId, invoiceNumber },
          ],
        },
      });

      if (existing) {
        throw new ConflictException('Invoice number already exists');
      }
    }

    return this.prisma.$transaction(async (transaction) => {
      let finalInvoiceNumber = invoiceNumber;
      if (!finalInvoiceNumber) {
        const year = prepared.issuedAt.getUTCFullYear();
        const sequence = await transaction.invoiceSequence.upsert({
          where: {
            organizationId_year: { organizationId: user.organizationId, year },
          },
          create: { organizationId: user.organizationId, year, nextValue: 1 },
          update: { nextValue: { increment: 1 } },
        });
        finalInvoiceNumber = `INV-${year}-${String(sequence.nextValue).padStart(6, '0')}`;
      }

      const invoice = await transaction.invoice.create({
        data: {
          ...prepared.invoiceData,
          organizationId: user.organizationId,
          invoiceNumber: finalInvoiceNumber,
          createdById: user.userId,
          items: { create: prepared.items },
        },
        include: invoiceInclude,
      });
      await this.writeActivity(transaction, {
        organizationId: user.organizationId,
        invoiceId: invoice.id,
        actorId: user.userId,
        action: 'INVOICE_CREATED',
        details: { invoiceNumber: finalInvoiceNumber },
      });
      await this.notifications.createInvoiceCreated(transaction, {
        organizationId: user.organizationId,
        userId: user.userId,
        invoiceId: invoice.id,
        invoiceNumber: finalInvoiceNumber,
      });
      await this.notifications.createInvoiceCreated(transaction, {
        organizationId: user.organizationId,
        userId: user.userId,
        invoiceId: invoice.id,
        invoiceNumber,
      });
      return invoice;
    });
  }

  async updateDraft(user: AuthenticatedUser, id: string, dto: UpdateInvoiceDto) {
    const current = await this.findOne(user, id);
    if (current.status !== InvoiceStatus.DRAFT) {
      throw new BadRequestException('Only draft invoices can be edited');
    }

    const merged = this.mergeDraft(current, dto);
    const prepared = await this.prepare(user, merged);
    return this.prisma.$transaction(async (transaction) => {
      await transaction.invoiceItem.deleteMany({ where: { invoiceId: id } });
      const invoice = await transaction.invoice.update({
        where: { id },
        data: {
          ...prepared.invoiceData,
          updatedById: user.userId,
          items: { create: prepared.items },
        },
        include: invoiceInclude,
      });
      await this.writeActivity(transaction, {
        organizationId: user.organizationId,
        invoiceId: id,
        actorId: user.userId,
        action: 'INVOICE_UPDATED',
        details: { invoiceNumber: invoice.invoiceNumber },
      });
      return invoice;
    });
  }

  async updateStatus(user: AuthenticatedUser, id: string, status: InvoiceStatus) {
    const current = await this.findOne(user, id);
    if (
      status === InvoiceStatus.SENT ||
      status === InvoiceStatus.VIEWED ||
      status === InvoiceStatus.OVERDUE
    ) {
      throw new BadRequestException(
        `${status} is set only by delivery, public-view, or overdue automation, which is not enabled yet`,
      );
    }
    if (!allowedTransitions[current.status].includes(status)) {
      throw new BadRequestException(
        `Invoice cannot transition from ${current.status} to ${status}`,
      );
    }

    const now = new Date();
    const invoice = await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.invoice.update({
        where: { id },
        data: {
          status,
          updatedById: user.userId,
          ...(status === InvoiceStatus.PAID ? { paidAt: now } : {}),
          ...(status === InvoiceStatus.CANCELLED ? { cancelledAt: now } : {}),
        },
        include: invoiceInclude,
      });
      await this.writeActivity(transaction, {
        organizationId: user.organizationId,
        invoiceId: id,
        actorId: user.userId,
        action: 'INVOICE_STATUS_CHANGED',
        details: { from: current.status, to: status },
      });
      return updated;
    });
    return invoice;
  }

  async removeDraft(user: AuthenticatedUser, id: string): Promise<void> {
    const current = await this.findOne(user, id);
    if (current.status !== InvoiceStatus.DRAFT) {
      throw new BadRequestException('Only draft invoices can be deleted');
    }
    await this.prisma.$transaction(async (transaction) => {
      await this.writeActivity(transaction, {
        organizationId: user.organizationId,
        invoiceId: id,
        actorId: user.userId,
        action: 'INVOICE_DELETED',
        details: { invoiceNumber: current.invoiceNumber },
      });
      await transaction.invoice.delete({ where: { id } });
    });
  }

  private async prepare(user: AuthenticatedUser, dto: CreateInvoiceDto) {
    const client = dto.clientId
      ? await this.prisma.client.findFirst({
          where: {
            id: dto.clientId,
            organizationId: user.organizationId,
            deletedAt: null,
          },
        })
      : null;
    if (dto.clientId && !client) throw new NotFoundException('Client not found');
    const clientName = client?.name ?? dto.clientName?.trim();
    if (!clientName) {
      throw new BadRequestException('clientName is required when clientId is not provided');
    }

    const rawIssue = dto.issueDate || dto.issuedAt;
    const rawDue = dto.dueDate || dto.dueAt;
    const issuedAt = rawIssue ? new Date(rawIssue) : new Date();
    const dueAt = rawDue ? new Date(rawDue) : new Date();
    if (dueAt < issuedAt) {
      throw new BadRequestException('Due date must be after issue date');
    }
    let totals;
    try {
      totals = calculateInvoice(dto.items || [], {
        taxRate: dto.taxRate,
        globalDiscountType: dto.globalDiscountType,
        globalDiscountValue: dto.globalDiscountValue,
        shippingAmount: dto.shippingAmount,
        depositPaid: dto.depositPaid,
      });
    } catch (error) {
      if (error instanceof InvoiceCalculationError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    const invoiceData: Omit<
      Prisma.InvoiceUncheckedCreateInput,
      'organizationId' | 'invoiceNumber' | 'createdById'
    > = {
      clientId: client?.id ?? null,
      currency: dto.currency || 'USD',
      issuedAt,
      dueAt,
      subtotal: totals.subtotal,
      globalDiscount: totals.globalDiscount,
      globalDiscountType: dto.globalDiscountType ?? DiscountType.NONE,
      globalDiscountValue: new Prisma.Decimal(dto.globalDiscountValue ?? 0),
      taxRate: new Prisma.Decimal(dto.taxRate ?? 0),
      taxAmount: totals.taxAmount,
      shippingAmount: totals.shippingAmount,
      totalAmount: totals.totalAmount,
      depositPaid: totals.depositPaid,
      balanceDue: totals.balanceDue,
      notes: dto.notes ?? null,
      paymentTerms: dto.paymentTerms ?? null,
      bankDetails: dto.bankDetails as Prisma.InputJsonValue | undefined,
      clientName,
      clientCompany: client?.company ?? dto.clientCompany ?? null,
      clientEmail: client?.email ?? dto.clientEmail ?? null,
      clientPhone: client?.phone ?? dto.clientPhone ?? null,
      clientAddress: client?.address ?? dto.clientAddress ?? null,
    };

    const items: Prisma.InvoiceItemCreateWithoutInvoiceInput[] = totals.items.map((item) => ({
      position: item.position,
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discountType: item.discountType,
      discountValue: item.discountValue,
      taxRate: item.taxRate,
      grossAmount: item.grossAmount,
      discountAmount: item.discountAmount,
      taxableAmount: item.taxableAmount,
      taxAmount: item.taxAmount,
      totalAmount: item.totalAmount,
    }));
    return { issuedAt, invoiceData, items };
  }

  private mergeDraft(
    current: Awaited<ReturnType<InvoicesService['findOne']>>,
    dto: UpdateInvoiceDto,
  ): CreateInvoiceDto {
    return {
      clientId: dto.clientId ?? current.clientId ?? '',
      invoiceNumber: current.invoiceNumber,
      issueDate: dto.issuedAt ?? current.issuedAt.toISOString(),
      dueDate: dto.dueAt ?? current.dueAt.toISOString(),
      clientName: dto.clientName ?? current.clientName,
      clientCompany: dto.clientCompany ?? current.clientCompany ?? undefined,
      clientEmail: dto.clientEmail ?? current.clientEmail ?? undefined,
      clientPhone: dto.clientPhone ?? current.clientPhone ?? undefined,
      clientAddress: dto.clientAddress ?? current.clientAddress ?? undefined,
      currency: dto.currency ?? current.currency,
      issuedAt: dto.issuedAt ?? current.issuedAt.toISOString(),
      dueAt: dto.dueAt ?? current.dueAt.toISOString(),
      globalDiscountType: dto.globalDiscountType ?? current.globalDiscountType,
      globalDiscountValue:
        dto.globalDiscountValue ?? current.globalDiscountValue.toNumber(),
      taxRate: dto.taxRate ?? current.taxRate.toNumber(),
      shippingAmount: dto.shippingAmount ?? current.shippingAmount.toNumber(),
      depositPaid: dto.depositPaid ?? current.depositPaid.toNumber(),
      notes: dto.notes ?? current.notes ?? undefined,
      paymentTerms: dto.paymentTerms ?? current.paymentTerms ?? undefined,
      bankDetails:
        dto.bankDetails ??
        (current.bankDetails as Record<string, string> | null | undefined) ??
        undefined,
      items:
        dto.items ??
        current.items.map((item) => ({
          description: item.description,
          quantity: item.quantity.toNumber(),
          unitPrice: item.unitPrice.toNumber(),
          discountType: item.discountType,
          discountValue: item.discountValue.toNumber(),
          taxRate: item.taxRate.toNumber(),
        })),
    };
  }

  private writeActivity(
    transaction: Prisma.TransactionClient,
    data: {
      organizationId: string;
      invoiceId: string;
      actorId: string;
      action: string;
      details: Prisma.InputJsonObject;
    },
  ) {
    return transaction.invoiceActivityLog.create({
      data: {
        ...data,
        details: data.details,
      },
    });
  }
}
