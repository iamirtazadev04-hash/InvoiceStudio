import { invoiceEmail } from './invoice-email';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { DiscountType, InvoiceStatus, Prisma } from '@prisma/client';
import { syncOverdueInvoices } from '../../common/constants/invoice.constants';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { AppConfig } from '../../config/configuration';
import { PrismaService } from '../../database/prisma.service';
import { AuthMailService } from '../auth/services/auth-mail.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { ForwardInvoiceDto } from './dto/forward-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { calculateInvoice, InvoiceCalculationError } from './invoice-calculator';
import {
  getInvoiceTemplateSchemaId,
  INVOICE_TEMPLATE_FIELD_SCHEMAS,
  isInvoiceTemplateId,
  validateInvoiceTemplateData,
} from './template-schema';
import {
  createPublicInvoiceToken,
  verifyPublicInvoiceTokenClaims,
} from './public-invoice-token';

const invoiceInclude = {
  items: { orderBy: { position: 'asc' as const } },
} satisfies Prisma.InvoiceInclude;

function normalizeInvoicePrefix(value?: string | null): string {
  const prefix = value?.trim().replace(/[^a-zA-Z0-9-]/g, '').replace(/-+$/, '') || 'INV';
  return prefix.replace(/^(INV)-\d{2}-\d{2}-20\d{2}$/i, '$1');
}

function parseExplicitInvoiceSequence(invoiceNumber: string, fallbackYear: number) {
  const valueMatch = invoiceNumber.match(/-(\d+)$/);
  if (!valueMatch) return null;
  const value = Number(valueMatch[1]);
  const yearMatch = invoiceNumber.match(/-(\d{2}|\d{4})-\d+$/);
  const yearPart = yearMatch?.[1];
  const year = yearPart ? (yearPart.length === 2 ? Number(`20${yearPart}`) : Number(yearPart)) : fallbackYear;
  const nextValue = value + 1;
  if (!Number.isSafeInteger(year) || !Number.isSafeInteger(nextValue)) return null;
  return { year, nextValue };
}

async function advanceExplicitSequence(
  transaction: Prisma.TransactionClient,
  organizationId: string,
  year: number,
  nextValue: number,
): Promise<void> {
  const sequence = await transaction.invoiceSequence.upsert({
    where: {
      organizationId_year: { organizationId, year },
    },
    create: { organizationId, year, nextValue },
    update: {},
  });
  if (sequence.nextValue < nextValue) {
    await transaction.invoiceSequence.update({
      where: {
        organizationId_year: { organizationId, year },
      },
      data: { nextValue },
    });
  }
}

function toRateNumber(value?: Prisma.Decimal | number | null): number | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'number') return value;
  if (value instanceof Prisma.Decimal) return value.toNumber();
  return new Prisma.Decimal(value).toNumber();
}

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    @Optional() private readonly mail?: AuthMailService,
    @Optional() private readonly config?: AppConfig,
  ) {}

  async list(user: AuthenticatedUser) {
    await syncOverdueInvoices(this.prisma, user.organizationId);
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
    const year = new Date().getUTCFullYear();
    const [settings, invoices, sequence] = await Promise.all([
      this.prisma.workspaceSettings.findUnique({
        where: { organizationId: user.organizationId },
        select: { invoicePrefix: true },
      }),
      this.prisma.invoice.findMany({
        where: { organizationId: user.organizationId },
        select: { invoiceNumber: true },
      }),
      this.prisma.invoiceSequence.findUnique({
        where: { organizationId_year: { organizationId: user.organizationId, year } },
        select: { nextValue: true },
      }),
    ]);
    const prefix = normalizeInvoicePrefix(settings?.invoicePrefix);
    const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const shortYear = String(year).slice(-2);
    const regex = new RegExp(`^${escapedPrefix}-(?:${year}|${shortYear})-(\\d+)$`, 'i');
    let maxNum = 0;
    for (const inv of invoices) {
      const match = inv.invoiceNumber.match(regex);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxNum) {
          maxNum = num;
        }
      }
    }

    const existingNumbers = new Set(
      invoices.map((inv) => inv.invoiceNumber.trim().toLowerCase()),
    );
    let nextVal = Math.max(maxNum + 1, sequence?.nextValue ?? 1);
    let nextInvoiceNumber = `${prefix}-${shortYear}-${String(nextVal).padStart(2, '0')}`;
    while (existingNumbers.has(nextInvoiceNumber.toLowerCase())) {
      nextVal += 1;
      nextInvoiceNumber = `${prefix}-${shortYear}-${String(nextVal).padStart(2, '0')}`;
    }
    return { nextInvoiceNumber };
  }

  async create(user: AuthenticatedUser, dto: CreateInvoiceDto) {
    const rawIssue = dto.issueDate || dto.issuedAt;
    const rawDue = dto.dueDate || dto.dueAt;
    const issuedAt = rawIssue ? new Date(rawIssue) : new Date();
    const dueAt = rawDue ? new Date(rawDue) : new Date();

    if (dueAt < issuedAt) {
      throw new BadRequestException({
        message: 'Please correct the invoice dates.',
        fieldErrors: { dueDate: 'Due date must be after issue date.' },
      });
    }

    const prepared = await this.prepare(user, dto, { allowMissingInvoiceNumber: true });

    const invoiceNumber = (dto.invoiceNumber || '').trim();
    if (invoiceNumber) {
      const existing = await this.prisma.invoice.findFirst({
        where: {
          organizationId: user.organizationId,
          invoiceNumber: { equals: invoiceNumber, mode: 'insensitive' },
        },
        select: { id: true },
      });

      if (existing) {
        throw new ConflictException('Invoice number already exists');
      }
    }

    return this.prisma.$transaction(async (transaction) => {
      let finalInvoiceNumber = invoiceNumber;
      if (!finalInvoiceNumber) {
        const year = prepared.issuedAt.getUTCFullYear();
        const shortYear = String(year).slice(-2);
        const [settings, existing] = await Promise.all([
          transaction.workspaceSettings.findUnique({
            where: { organizationId: user.organizationId },
            select: { invoicePrefix: true },
          }),
          transaction.invoice.findMany({
            where: { organizationId: user.organizationId },
            select: { invoiceNumber: true },
          }),
        ]);
        const existingNumbers = new Set(
          existing.map((inv) => inv.invoiceNumber.trim().toLowerCase()),
        );
        const prefix = normalizeInvoicePrefix(settings?.invoicePrefix);
        const sequence = await transaction.invoiceSequence.upsert({
          where: {
            organizationId_year: { organizationId: user.organizationId, year },
          },
          create: { organizationId: user.organizationId, year, nextValue: 1 },
          update: { nextValue: { increment: 1 } },
        });
        let candidateVal = sequence.nextValue;
        finalInvoiceNumber = `${prefix}-${shortYear}-${String(candidateVal).padStart(2, '0')}`;
        while (existingNumbers.has(finalInvoiceNumber.toLowerCase())) {
          candidateVal += 1;
          finalInvoiceNumber = `${prefix}-${shortYear}-${String(candidateVal).padStart(2, '0')}`;
        }
        if (candidateVal !== sequence.nextValue) {
          await advanceExplicitSequence(transaction, user.organizationId, year, candidateVal + 1);
        }
      } else {
        const explicitSequence = parseExplicitInvoiceSequence(
          invoiceNumber,
          prepared.issuedAt.getUTCFullYear(),
        );
        if (explicitSequence) {
          await advanceExplicitSequence(
            transaction,
            user.organizationId,
            explicitSequence.year,
            explicitSequence.nextValue,
          );
        }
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
      return invoice;
    });
  }

  async updateDraft(user: AuthenticatedUser, id: string, dto: UpdateInvoiceDto) {
    const current = await this.findOne(user, id);
    if (current.status !== InvoiceStatus.DRAFT) {
      throw new BadRequestException('Only draft invoices can be edited');
    }

    const merged = this.mergeDraft(current, dto);
    // A draft can be renumbered, as long as no other invoice uses the number.
    const newNumber = merged.invoiceNumber !== current.invoiceNumber ? merged.invoiceNumber : null;
    if (newNumber) {
      const taken = await this.prisma.invoice.findFirst({
        where: {
          organizationId: user.organizationId,
          invoiceNumber: { equals: newNumber, mode: 'insensitive' },
          id: { not: id },
        },
        select: { id: true },
      });
      if (taken) throw new ConflictException('This invoice number is already used.');
    }
    const prepared = await this.prepare(user, merged);
    return this.prisma.$transaction(async (transaction) => {
      await transaction.invoiceItem.deleteMany({
        where: {
          invoiceId: id,
          invoice: { organizationId: user.organizationId },
        },
      });
      const invoice = await transaction.invoice.update({
        where: { id, organizationId: user.organizationId },
        data: {
          ...prepared.invoiceData,
          ...(newNumber ? { invoiceNumber: newNumber } : {}),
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

    const now = new Date();
    const invoice = await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.invoice.update({
        where: { id, organizationId: user.organizationId },
        data: {
          status,
          updatedById: user.userId,
          ...(status === InvoiceStatus.SENT && !current.sentAt ? { sentAt: now } : {}),
          ...(status === InvoiceStatus.VIEWED && !current.viewedAt ? { viewedAt: now } : {}),
          ...(status === InvoiceStatus.PAID
            ? { paidAt: current.paidAt ?? now, balanceDue: new Prisma.Decimal(0) }
            : current.status === InvoiceStatus.PAID
              ? { paidAt: null, balanceDue: current.totalAmount.minus(current.depositPaid) }
              : {}),
          ...(status === InvoiceStatus.CANCELLED
            ? { cancelledAt: current.cancelledAt ?? now }
            : current.status === InvoiceStatus.CANCELLED
              ? { cancelledAt: null }
              : {}),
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
      if (status === InvoiceStatus.PAID && current.status !== InvoiceStatus.PAID) {
        await this.notifications.createInvoicePaid(transaction, {
          organizationId: user.organizationId,
          userId: current.createdById ?? user.userId,
          invoiceId: id,
          invoiceNumber: updated.invoiceNumber,
        });
      }
      return updated;
    });
    return invoice;
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private buildPublicUrl(
    invoiceId: string,
    linkVersion: number,
  ): { token: string; publicUrl: string } {
    if (!this.config) {
      throw new BadRequestException('Public invoice signing is not configured');
    }
    const token = createPublicInvoiceToken(
      invoiceId,
      this.config.publicInvoiceTokenSecret,
      this.config.publicInvoiceTokenTtlSeconds,
      Date.now(),
      linkVersion,
    );
    const baseUrl = this.config.appPublicUrl.replace(/\/+$/, '');
    return { token, publicUrl: `${baseUrl}/public/${token}` };
  }

  async getPublicLink(user: AuthenticatedUser, id: string) {
    return this.prisma.$transaction(async (transaction) => {
      const current = await transaction.invoice.findFirst({
        where: { id, organizationId: user.organizationId },
        select: { status: true },
      });
      if (!current) throw new NotFoundException('Invoice not found');
      if (
        current.status === InvoiceStatus.DRAFT ||
        current.status === InvoiceStatus.CANCELLED
      ) {
        throw new BadRequestException(
          'Only issued invoices can have a public link',
        );
      }

      const rotated = await transaction.invoice.updateMany({
        where: {
          id,
          organizationId: user.organizationId,
          status: { notIn: [InvoiceStatus.DRAFT, InvoiceStatus.CANCELLED] },
        },
        data: { publicLinkVersion: { increment: 1 } },
      });
      if (rotated.count !== 1) {
        throw new ConflictException('Invoice status changed; try again');
      }
      const invoice = await transaction.invoice.findUnique({
        where: { id },
        select: { publicLinkVersion: true },
      });
      if (!invoice) throw new NotFoundException('Invoice not found');
      return this.buildPublicUrl(id, invoice.publicLinkVersion);
    });
  }

  async revokePublicLink(user: AuthenticatedUser, id: string) {
    const result = await this.prisma.invoice.updateMany({
      where: { id, organizationId: user.organizationId },
      data: { publicLinkVersion: { increment: 1 } },
    });
    if (result.count !== 1) throw new NotFoundException('Invoice not found');
    return { id, revoked: true };
  }

  async findPublicByToken(token: string) {
    if (!this.config) {
      throw new NotFoundException('Invoice not found');
    }
    const claims = verifyPublicInvoiceTokenClaims(
      token,
      this.config.publicInvoiceTokenSecret,
      Date.now(),
      this.config.previousPublicInvoiceTokenSecret,
    );
    if (!claims) {
      throw new NotFoundException('Invoice not found');
    }

    const invoice = await this.prisma.withPublicInvoice(
      claims.invoiceId,
      async (transaction) => {
        const found = await transaction.invoice.findUnique({
          where: { id: claims.invoiceId },
          select: {
            id: true,
            organizationId: true,
            publicLinkVersion: true,
            invoiceNumber: true,
            status: true,
            currency: true,
            templateKey: true,
            fontKey: true,
            accentColor: true,
            brandTagline: true,
            appearance: true,
            issuedAt: true,
            dueAt: true,
            subtotal: true,
            globalDiscount: true,
            taxAmount: true,
            shippingAmount: true,
            totalAmount: true,
            depositPaid: true,
            balanceDue: true,
            notes: true,
            paymentTerms: true,
            bankDetails: true,
            clientName: true,
            clientCompany: true,
            senderName: true,
            senderEmail: true,
            senderPhone: true,
            senderAddress: true,
            senderLogoUrl: true,
            viewedAt: true,
            paidAt: true,
            cancelledAt: true,
            organization: { select: { name: true } },
            items: {
              orderBy: { position: 'asc' },
              select: {
                position: true,
                description: true,
                quantity: true,
                unitPrice: true,
                discountType: true,
                discountValue: true,
                taxRate: true,
                totalAmount: true,
              },
            },
          },
        });
        if (
          !found ||
          found.publicLinkVersion !== claims.linkVersion ||
          found.status === InvoiceStatus.DRAFT ||
          found.status === InvoiceStatus.CANCELLED
        ) {
          return null;
        }
        return found;
      },
    );
    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    const {
      organizationId: _orgId,
      publicLinkVersion: _publicLinkVersion,
      items,
      ...publicView
    } = invoice;
    return {
      ...publicView,
      items: items.map(({ totalAmount, ...item }) => ({
        ...item,
        lineTotal: totalAmount,
      })),
    };
  }

  async forwardInvoice(
    user: AuthenticatedUser,
    id: string,
    dto: ForwardInvoiceDto,
  ) {
    const current = await this.findOne(user, id);
    if (current.status === InvoiceStatus.CANCELLED) {
      throw new BadRequestException('Cancelled invoices cannot be forwarded');
    }
    const recipient = dto.to?.trim() || current.clientEmail?.trim();
    if (!recipient) {
      throw new BadRequestException('Recipient email is required');
    }
    if (!this.mail) {
      throw new BadRequestException('Email service is unavailable');
    }

    const { publicUrl } = await this.prisma.withOrganization(
      user.organizationId,
      user.userId,
      async (transaction) => {
        const rotated = await transaction.invoice.updateMany({
          where: {
            id: current.id,
            organizationId: user.organizationId,
            status: { not: InvoiceStatus.CANCELLED },
          },
          data: { publicLinkVersion: { increment: 1 } },
        });
        if (rotated.count !== 1) {
          throw new ConflictException('Invoice status changed; try again');
        }
        const invoice = await transaction.invoice.findUnique({
          where: { id: current.id },
          select: { publicLinkVersion: true },
        });
        if (!invoice) throw new NotFoundException('Invoice not found');
        return this.buildPublicUrl(current.id, invoice.publicLinkVersion);
      },
    );
    // `pdf=1` makes the public page open the invoice as a PDF.
    const pdfUrl = `${publicUrl}?pdf=1`;
    const dueDateStr = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(current.dueAt);
    let amountStr: string;
    try {
      amountStr = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: current.currency,
      }).format(Number(current.balanceDue.toString()));
    } catch {
      amountStr = `${current.currency} ${current.balanceDue.toString()}`;
    }
    const email = invoiceEmail({
      clientName: current.clientName,
      businessName: current.senderName?.trim() || 'Invoice XD',
      tagline: current.brandTagline,
      invoiceNumber: current.invoiceNumber,
      amount: amountStr,
      dueDate: dueDateStr,
      pdfUrl,
      message: dto.message,
    });
    const subject = dto.subject?.trim() || email.subject;
    const { text, html } = email;

    await this.mail.sendEmail({
      organizationId: user.organizationId,
      to: recipient,
      cc: dto.cc,
      bcc: dto.bcc,
      subject,
      text,
      html,
    });

    const now = new Date();
    const updated = await this.prisma.$transaction(async (transaction) => {
      const nextStatus =
        current.status === InvoiceStatus.DRAFT
          ? InvoiceStatus.SENT
          : current.status;
      const saved = await transaction.invoice.update({
        where: {
          id: current.id,
          organizationId: user.organizationId,
        },
        data: {
          status: nextStatus,
          updatedById: user.userId,
          sentAt: current.sentAt ?? now,
        },
        include: invoiceInclude,
      });
      await this.writeActivity(transaction, {
        organizationId: user.organizationId,
        invoiceId: current.id,
        actorId: user.userId,
        action: 'INVOICE_FORWARDED',
        details: { to: recipient, status: nextStatus },
      });
      return saved;
    });

    return { invoice: updated, sentTo: recipient, publicUrl };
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
      await transaction.invoice.delete({
        where: { id, organizationId: user.organizationId },
      });
    });
  }

  private async prepare(
    user: AuthenticatedUser,
    dto: CreateInvoiceDto,
    options: { allowMissingInvoiceNumber?: boolean } = {},
  ) {
    const [client, settings, organizationDefaults] = await Promise.all([
      dto.clientId
        ? this.prisma.client.findFirst({
            where: {
              id: dto.clientId,
              organizationId: user.organizationId,
              deletedAt: null,
            },
          })
        : Promise.resolve(null),
      this.prisma.workspaceSettings.findUnique({
        where: { organizationId: user.organizationId },
        select: {
          defaultCurrency: true,
          defaultTaxRate: true,
          defaultNotes: true,
        },
      }),
      this.prisma.organization.findUnique({
        where: { id: user.organizationId },
        select: {
          defaultCurrency: true,
          defaultTemplateKey: true,
          defaultFontKey: true,
          defaultAccentColor: true,
        },
      }),
    ]);
    const requestedTemplate = dto.templateKey ?? organizationDefaults?.defaultTemplateKey;
    const templateKey = isInvoiceTemplateId(requestedTemplate) ? requestedTemplate : 'classic';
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
      throw new BadRequestException({
        message: 'Please correct the invoice dates.',
        fieldErrors: { dueDate: 'Due date must be after issue date.' },
      });
    }
    const currency = dto.currency ?? settings?.defaultCurrency ?? organizationDefaults?.defaultCurrency ?? 'USD';

    const fieldErrors = validateInvoiceTemplateData(
      templateKey,
      {
        ...dto,
        issueDate: rawIssue ?? issuedAt.toISOString(),
        dueDate: rawDue ?? dueAt.toISOString(),
        currency,
      },
      { allowMissingInvoiceNumber: options.allowMissingInvoiceNumber === true },
    );
    if (Object.keys(fieldErrors).length > 0) {
      throw new BadRequestException({
        message: 'Invoice fields do not match the selected template.',
        fieldErrors,
      });
    }
    const schemaId = getInvoiceTemplateSchemaId(templateKey) ?? 'classic';
    const templateFields = new Set(
      INVOICE_TEMPLATE_FIELD_SCHEMAS[schemaId].fields.map(
        (field) => field.name,
      ),
    );

    const taxRate = templateFields.has('taxRate')
      ? dto.taxRate ?? toRateNumber(settings?.defaultTaxRate) ?? 0
      : 0;
    const globalDiscountType = templateFields.has('globalDiscountType')
      ? dto.globalDiscountType
      : DiscountType.NONE;
    const globalDiscountValue = templateFields.has('globalDiscountValue')
      ? dto.globalDiscountValue ?? 0
      : 0;
    const shippingAmount = templateFields.has('shippingAmount') ? dto.shippingAmount ?? 0 : 0;
    const depositPaid = templateFields.has('depositPaid') ? dto.depositPaid ?? 0 : 0;
    let totals;
    try {
      totals = calculateInvoice(dto.items || [], {
        taxRate,
        globalDiscountType,
        globalDiscountValue,
        shippingAmount,
        depositPaid,
      });
    } catch (error) {
      if (error instanceof InvoiceCalculationError) {
        const candidate = error.message.match(/^([a-zA-Z][a-zA-Z0-9.]*)/)?.[1];
        const field = candidate === 'depositPaid'
          ? 'depositPaid'
          : candidate === 'shippingAmount'
            ? 'shippingAmount'
            : candidate === 'globalDiscountValue' || candidate === 'taxRate'
              ? candidate
              : 'items';
        throw new BadRequestException({
          message: 'Please correct the highlighted invoice fields.',
          fieldErrors: { [field]: error.message },
        });
      }
      throw error;
    }

    const invoiceData: Omit<
      Prisma.InvoiceUncheckedCreateInput,
      'organizationId' | 'invoiceNumber' | 'createdById'
    > = {
      clientId: client?.id ?? null,
      currency,
      issuedAt,
      dueAt,
      subtotal: totals.subtotal,
      globalDiscount: totals.globalDiscount,
      globalDiscountType: globalDiscountType ?? DiscountType.NONE,
      globalDiscountValue: new Prisma.Decimal(globalDiscountValue),
      taxRate: new Prisma.Decimal(taxRate),
      taxAmount: totals.taxAmount,
      shippingAmount: totals.shippingAmount,
      totalAmount: totals.totalAmount,
      depositPaid: totals.depositPaid,
      balanceDue: totals.balanceDue,
      notes: templateFields.has('notes') ? dto.notes ?? settings?.defaultNotes ?? null : null,
      paymentTerms: templateFields.has('paymentTerms')
        ? [dto.paymentTerms, dto.paymentMethod].filter(Boolean).join(' · ') || null
        : null,
      bankDetails: templateFields.has('bankDetails')
        ? dto.bankDetails as Prisma.InputJsonValue | undefined
        : Prisma.DbNull,
      clientName,
      clientCompany: client?.company ?? dto.clientCompany ?? null,
      clientEmail: dto.clientEmail ?? client?.email ?? null,
      clientPhone: client?.phone ?? dto.clientPhone ?? null,
      clientAddress: client?.address ?? dto.clientAddress ?? null,
      senderName: dto.senderName?.trim() || null,
      senderEmail: dto.senderEmail?.trim() || null,
      senderPhone: dto.senderPhone?.trim() || null,
      senderAddress: dto.senderAddress?.trim() || null,
      senderLogoUrl: dto.senderLogoUrl ?? null,
      templateKey,
      fontKey: dto.fontKey ?? organizationDefaults?.defaultFontKey ?? 'studio',
      accentColor: dto.accentColor ?? organizationDefaults?.defaultAccentColor ?? '#F7F2E9',
      brandTagline: templateFields.has('brandTagline') ? dto.brandTagline?.trim() || null : null,
      appearance: dto.appearance ? ({ ...dto.appearance } as Prisma.InputJsonObject) : Prisma.DbNull,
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
    const templateKey = dto.templateKey ?? current.templateKey ?? 'classic';
    const schemaId = getInvoiceTemplateSchemaId(templateKey) ?? 'classic';
    const schema = INVOICE_TEMPLATE_FIELD_SCHEMAS[
      schemaId
    ];
    const supports = (name: string) => schema?.fields.some((field) => field.name === name) ?? false;
    const savedPaymentParts = (current.paymentTerms ?? '').split(' · ');
    return {
      clientId: dto.clientId ?? current.clientId ?? '',
      invoiceNumber: dto.invoiceNumber?.trim() || current.invoiceNumber,
      issueDate: dto.issueDate ?? dto.issuedAt ?? current.issuedAt.toISOString(),
      dueDate: dto.dueDate ?? dto.dueAt ?? current.dueAt.toISOString(),
      clientName: dto.clientName ?? current.clientName,
      clientCompany: dto.clientCompany ?? current.clientCompany ?? undefined,
      clientEmail: dto.clientEmail ?? current.clientEmail ?? undefined,
      clientPhone: dto.clientPhone ?? current.clientPhone ?? undefined,
      clientAddress: dto.clientAddress ?? current.clientAddress ?? undefined,
      senderName: dto.senderName ?? current.senderName ?? undefined,
      senderEmail: dto.senderEmail ?? current.senderEmail ?? undefined,
      senderPhone: dto.senderPhone ?? current.senderPhone ?? undefined,
      senderAddress: dto.senderAddress ?? current.senderAddress ?? undefined,
      // An explicit null removes the logo; leaving the field out keeps it.
      senderLogoUrl: dto.senderLogoUrl === null ? undefined : dto.senderLogoUrl ?? current.senderLogoUrl ?? undefined,
      currency: dto.currency ?? current.currency,
      issuedAt: dto.issueDate ?? dto.issuedAt ?? current.issuedAt.toISOString(),
      dueAt: dto.dueDate ?? dto.dueAt ?? current.dueAt.toISOString(),
      globalDiscountType: supports('globalDiscountType')
        ? dto.globalDiscountType ?? current.globalDiscountType
        : undefined,
      globalDiscountValue:
        supports('globalDiscountValue')
          ? dto.globalDiscountValue ?? current.globalDiscountValue.toNumber()
          : undefined,
      taxRate: supports('taxRate') ? dto.taxRate ?? current.taxRate.toNumber() : undefined,
      shippingAmount: supports('shippingAmount')
        ? dto.shippingAmount ?? current.shippingAmount.toNumber()
        : undefined,
      depositPaid: supports('depositPaid')
        ? dto.depositPaid ?? current.depositPaid.toNumber()
        : undefined,
      notes: supports('notes') ? dto.notes ?? current.notes ?? undefined : undefined,
      paymentTerms: supports('paymentTerms')
        ? dto.paymentTerms ?? savedPaymentParts[0] ?? undefined
        : undefined,
      paymentMethod: supports('paymentMethod')
        // Terms sent already joined with the method must not get the saved method appended again.
        ? dto.paymentMethod ?? (dto.paymentTerms?.includes(' · ') ? undefined : savedPaymentParts[1])
        : undefined,
      bankDetails: supports('bankDetails')
        ?
        dto.bankDetails ??
        (current.bankDetails as Record<string, string> | null | undefined) ??
        undefined
        : undefined,
      templateKey,
      fontKey: dto.fontKey ?? current.fontKey,
      accentColor: dto.accentColor ?? current.accentColor,
      brandTagline: supports('brandTagline')
        ? dto.brandTagline ?? current.brandTagline ?? undefined
        : undefined,
      // An explicit null removes the colour choices; leaving the field out keeps them.
      appearance:
        dto.appearance === null
          ? undefined
          : dto.appearance ?? (current.appearance as CreateInvoiceDto['appearance']) ?? undefined,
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
