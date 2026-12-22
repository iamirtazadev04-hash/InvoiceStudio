import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { InvoiceStatus, Prisma } from '@prisma/client';
import { AppConfig } from '../../config/configuration';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { verifyPublicInvoiceTokenClaims } from './public-invoice-token';
import {
  buildSafepayCheckoutUrl,
  createSafepaySession,
  SAFEPAY_CURRENCIES,
  verifySafepayWebhook,
  webhookOrderId,
  webhookReportsPaid,
  webhookTracker,
} from './safepay';

@Injectable()
export class InvoicePaymentsService {
  private readonly logger = new Logger(InvoicePaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly notifications: NotificationsService,
  ) {}

  /** Starts a Safepay checkout for the invoice behind a public link and returns where to send the payer. */
  async createCheckout(token: string): Promise<{ checkoutUrl: string }> {
    const publicKey = this.config.safepayPublicKey;
    const secretKey = this.config.safepaySecretKey;
    if (!publicKey || !secretKey) {
      throw new ServiceUnavailableException('Online payments are not configured');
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

    const invoice = await this.prisma.withPublicInvoice(claims.invoiceId, (transaction) =>
      transaction.invoice.findUnique({
        where: { id: claims.invoiceId },
        select: {
          id: true,
          organizationId: true,
          publicLinkVersion: true,
          status: true,
          currency: true,
          balanceDue: true,
        },
      }),
    );
    if (
      !invoice ||
      invoice.publicLinkVersion !== claims.linkVersion ||
      invoice.status === InvoiceStatus.DRAFT ||
      invoice.status === InvoiceStatus.CANCELLED
    ) {
      throw new NotFoundException('Invoice not found');
    }
    if (invoice.status === InvoiceStatus.PAID || invoice.balanceDue.lte(0)) {
      throw new BadRequestException('This invoice is already paid');
    }
    const currency = invoice.currency.toUpperCase();
    if (!SAFEPAY_CURRENCIES.has(currency)) {
      throw new BadRequestException(`Online payment is not available for ${currency} invoices`);
    }

    const environment = this.config.safepayEnvironment;
    const amount = invoice.balanceDue.toDecimalPlaces(2);
    let tracker: string;
    let tbt: string;
    try {
      ({ tracker, tbt } = await createSafepaySession({
        credentials: { environment, publicKey, secretKey },
        // Safepay takes the lowest denomination: paisa for PKR, cents for USD.
        amountMinor: amount.mul(100).toDecimalPlaces(0).toNumber(),
        currency,
        orderId: invoice.id,
      }));
    } catch (error) {
      this.logger.error(`safepay_tracker_failed invoice=${invoice.id}: ${error instanceof Error ? error.message : error}`);
      throw new ServiceUnavailableException('Payment could not be started. Please try again.');
    }

    await this.prisma.safepayPayment.create({
      data: {
        tracker,
        invoiceId: invoice.id,
        organizationId: invoice.organizationId,
        amount,
        currency,
      },
    });

    const returnUrl = `${this.config.appPublicUrl.replace(/\/$/, '')}/public/${encodeURIComponent(token)}`;
    return {
      checkoutUrl: buildSafepayCheckoutUrl({
        environment,
        tracker,
        tbt,
        orderId: invoice.id,
        redirectUrl: `${returnUrl}?payment=success`,
        cancelUrl: `${returnUrl}?payment=cancelled`,
      }),
    };
  }

  /**
   * Safepay webhook. Only a correctly signed event that reports a completed payment for a tracker we
   * issued marks the invoice paid; it is updated inside its own organization's tenant context.
   */
  async handleWebhook(body: unknown, signature: unknown): Promise<{ received: true }> {
    if (!verifySafepayWebhook(body, signature, this.config.safepayWebhookSecret)) {
      throw new UnauthorizedException('Invalid signature');
    }
    const tracker = webhookTracker(body);
    if (!tracker || !webhookReportsPaid(body)) {
      return { received: true };
    }

    const payment = await this.prisma.safepayPayment.findUnique({ where: { tracker } });
    const orderId = webhookOrderId(body);
    if (!payment || payment.status === 'PAID' || (orderId !== null && orderId !== payment.invoiceId)) {
      return { received: true };
    }

    const now = new Date();
    await this.prisma.withOrganization(payment.organizationId, undefined, async (transaction) => {
      const invoice = await transaction.invoice.findFirst({
        where: { id: payment.invoiceId, organizationId: payment.organizationId },
        select: {
          id: true,
          status: true,
          paidAt: true,
          depositPaid: true,
          invoiceNumber: true,
          createdById: true,
        },
      });
      await transaction.safepayPayment.update({
        where: { tracker },
        data: { status: 'PAID', paidAt: now },
      });
      if (!invoice || invoice.status === InvoiceStatus.PAID || invoice.status === InvoiceStatus.CANCELLED) {
        return;
      }
      await transaction.invoice.update({
        where: { id: invoice.id, organizationId: payment.organizationId },
        data: {
          status: InvoiceStatus.PAID,
          paidAt: invoice.paidAt ?? now,
          balanceDue: new Prisma.Decimal(0),
        },
      });
      await transaction.invoiceActivityLog.create({
        data: {
          organizationId: payment.organizationId,
          invoiceId: invoice.id,
          action: 'INVOICE_PAID_ONLINE',
          details: {
            provider: 'safepay',
            tracker,
            amount: payment.amount.toString(),
            currency: payment.currency,
            from: invoice.status,
          },
        },
      });
      await this.notifications.createInvoicePaid(transaction, {
        organizationId: payment.organizationId,
        userId: invoice.createdById,
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
      });
    });
    return { received: true };
  }
}
