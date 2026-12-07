import { Injectable, NotFoundException } from '@nestjs/common';
import { InvoiceStatus, Prisma } from '@prisma/client';
import {
  BILLED_INVOICE_STATUSES,
  UNPAID_INVOICE_STATUSES,
  isOverdueInvoice,
  overdueInvoiceWhere,
} from '../../common/constants/invoice.constants';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { PrismaService } from '../../database/prisma.service';
import {
  ClientStatusFilter,
  ListClientsQueryDto,
} from './dto/list-clients.query.dto';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';

type ClientRowStatus =
  | ClientStatusFilter.ACTIVE
  | ClientStatusFilter.OVERDUE
  | ClientStatusFilter.NO_INVOICES;

type ClientInvoiceRow = {
  status: InvoiceStatus;
  dueAt: Date;
  issuedAt: Date;
  totalAmount: Prisma.Decimal;
  balanceDue: Prisma.Decimal;
};

type ClientWithInvoices = {
  id: string;
  organizationId: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  currency: string;
  taxId: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  invoices: ClientInvoiceRow[];
};

export interface ClientSummary {
  id: string;
  organizationId: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  currency: string;
  taxId: string | null;
  notes: string | null;
  invoiceCount: number;
  totalBilled: number;
  outstanding: number;
  lastInvoiceAt: string | null;
  status: ClientRowStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ClientDirectorySummary {
  totalClients: number;
  totalBilled: number;
  outstanding: number;
  overdueClients: number;
  currency: string;
}

export interface ClientDirectory {
  items: ClientSummary[];
  summary: ClientDirectorySummary;
  total: number;
  page: number;
  pageSize: number;
}

function money(value: number): number {
  return Number(value.toFixed(2));
}

function sumDecimal(rows: ClientInvoiceRow[], key: 'totalAmount' | 'balanceDue') {
  return money(rows.reduce((total, row) => total + row[key].toNumber(), 0));
}

function summarizeClient(
  client: ClientWithInvoices,
  now: Date,
): ClientSummary {
  const invoices = client.invoices;
  const overdue = invoices.filter((invoice) =>
    isOverdueInvoice(invoice, now),
  );
  const unpaid = invoices.filter((invoice) =>
    UNPAID_INVOICE_STATUSES.includes(invoice.status),
  );
  const billed = invoices.filter((invoice) =>
    BILLED_INVOICE_STATUSES.includes(invoice.status),
  );
  const lastInvoiceAt = invoices.reduce<Date | null>(
    (latest, invoice) =>
      !latest || invoice.issuedAt.getTime() > latest.getTime()
        ? invoice.issuedAt
        : latest,
    null,
  );

  return {
    id: client.id,
    organizationId: client.organizationId,
    name: client.name,
    company: client.company,
    email: client.email,
    phone: client.phone,
    address: client.address,
    currency: client.currency,
    taxId: client.taxId,
    notes: client.notes,
    invoiceCount: invoices.length,
    totalBilled: sumDecimal(billed, 'totalAmount'),
    outstanding: sumDecimal(unpaid, 'balanceDue'),
    lastInvoiceAt: lastInvoiceAt ? lastInvoiceAt.toISOString() : null,
    status: overdue.length
      ? ClientStatusFilter.OVERDUE
      : invoices.length
        ? ClientStatusFilter.ACTIVE
        : ClientStatusFilter.NO_INVOICES,
    createdAt: client.createdAt.toISOString(),
    updatedAt: client.updatedAt.toISOString(),
  };
}

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    user: AuthenticatedUser,
    query: ListClientsQueryDto = {},
  ): Promise<ClientDirectory> {
    const now = new Date();
    const organizationId = user.organizationId;
    const page = Math.max(query.page ?? 1, 1);
    const pageSize = Math.min(Math.max(query.pageSize ?? 10, 1), 100);
    const search = query.search?.trim();

    const baseWhere: Prisma.ClientWhereInput = {
      organizationId,
      deletedAt: null,
    };
    const searchWhere: Prisma.ClientWhereInput = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { company: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};
    const where: Prisma.ClientWhereInput = {
      ...baseWhere,
      ...searchWhere,
      ...this.statusWhere(query.status, now, organizationId),
    };

    const select: Prisma.ClientSelect = {
      id: true,
      organizationId: true,
      name: true,
      company: true,
      email: true,
      phone: true,
      address: true,
      currency: true,
      taxId: true,
      notes: true,
      createdAt: true,
      updatedAt: true,
      invoices: {
        where: { organizationId },
        select: {
          status: true,
          dueAt: true,
          issuedAt: true,
          totalAmount: true,
          balanceDue: true,
        },
      },
    };

    const clientInvoiceFilter: Prisma.InvoiceWhereInput['client'] = {
      is: { organizationId, deletedAt: null },
    };

    const [rows, total, totalClients, overdueClients, billed, outstanding, settings, organization] =
      await Promise.all([
        this.prisma.client.findMany({
          where,
          orderBy: { name: 'asc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
          select,
        }),
        this.prisma.client.count({ where }),
        this.prisma.client.count({ where: baseWhere }),
        this.prisma.client.count({
          where: {
            ...baseWhere,
            invoices: {
              some: { organizationId, ...overdueInvoiceWhere(now) },
            },
          },
        }),
        this.prisma.invoice.aggregate({
          where: {
            organizationId,
            client: clientInvoiceFilter,
            status: { in: BILLED_INVOICE_STATUSES },
          },
          _sum: { totalAmount: true },
        }),
        this.prisma.invoice.aggregate({
          where: {
            organizationId,
            client: clientInvoiceFilter,
            status: { in: UNPAID_INVOICE_STATUSES },
          },
          _sum: { balanceDue: true },
        }),
        this.prisma.workspaceSettings.findUnique({
          where: { organizationId },
          select: { defaultCurrency: true },
        }),
        this.prisma.organization.findUnique({
          where: { id: organizationId },
          select: { defaultCurrency: true },
        }),
      ]);

    return {
      items: (rows as ClientWithInvoices[]).map((row) =>
        summarizeClient(row, now),
      ),
      summary: {
        totalClients,
        totalBilled: money(billed._sum.totalAmount?.toNumber() ?? 0),
        outstanding: money(outstanding._sum.balanceDue?.toNumber() ?? 0),
        overdueClients,
        currency:
          settings?.defaultCurrency?.trim() ||
          organization?.defaultCurrency?.trim() ||
          'USD',
      },
      total,
      page,
      pageSize,
    };
  }

  private statusWhere(
    status: ClientStatusFilter | undefined,
    now: Date,
    organizationId: string,
  ): Prisma.ClientWhereInput {
    switch (status) {
      case ClientStatusFilter.OVERDUE:
        return {
          invoices: {
            some: { organizationId, ...overdueInvoiceWhere(now) },
          },
        };
      case ClientStatusFilter.ACTIVE:
        return {
          invoices: {
            some: { organizationId },
            none: { organizationId, ...overdueInvoiceWhere(now) },
          },
        };
      case ClientStatusFilter.NO_INVOICES:
        return {
          invoices: { none: { organizationId } },
        };
      default:
        return {};
    }
  }

  async create(user: AuthenticatedUser, dto: CreateClientDto) {
    return this.prisma.client.create({
      data: { ...dto, organizationId: user.organizationId },
    });
  }

  async findOne(user: AuthenticatedUser, id: string) {
    const client = await this.prisma.client.findFirst({
      where: { id, organizationId: user.organizationId, deletedAt: null },
    });
    if (!client) throw new NotFoundException('Client not found');
    return client;
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateClientDto) {
    await this.findOne(user, id);
    return this.prisma.client.update({
      where: { id, organizationId: user.organizationId, deletedAt: null },
      data: dto,
    });
  }

  async remove(user: AuthenticatedUser, id: string): Promise<void> {
    const result = await this.prisma.client.updateMany({
      where: { id, organizationId: user.organizationId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (result.count === 0) throw new NotFoundException('Client not found');
  }
}
