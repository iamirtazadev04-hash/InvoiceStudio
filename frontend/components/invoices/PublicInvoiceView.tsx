"use client";

import { parseAppearance } from "../../lib/invoice/appearance";
import { useEffect, useRef, useState } from "react";
import {
  createPublicPayment,
  getPublicInvoice,
  type PublicInvoiceDetail,
} from "../../lib/api/invoices";
import type { InvoiceCalculationResult } from "../../lib/invoice/calculations";
import type { Invoice } from "../../lib/invoice/types";
import InvoicePreview from "./InvoicePreview";
import type { InvoicePreviewModel } from "./invoicePreviewModel";
import { PublicInvoiceSkeleton } from "../ui/Skeleton";
import styles from "./PublicInvoiceView.module.css";

type PublicInvoiceViewProps = {
  token: string;
  /** Open the invoice straight as a PDF (links ending in ?pdf=1). */
  openPdf?: boolean;
  /** ?pay=1 (the PDF Pay Now link): start checkout as soon as the invoice loads. */
  startPayment?: boolean;
  /** ?payment=success|cancelled, set by Safepay when the payer comes back. */
  paymentResult?: string;
};

function toNumber(value: string | number | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function buildPreview(data: PublicInvoiceDetail): {
  invoice: Invoice;
  calculation: InvoiceCalculationResult;
  model: InvoicePreviewModel;
} {
  const items = data.items.map((item, index) => {
    const lineTotal = toNumber(item.lineTotal);
    const taxRate = toNumber(item.taxRate);
    const taxableAmount = taxRate > 0 ? lineTotal / (1 + taxRate) : lineTotal;
    return {
      id: `${data.id}-item-${index + 1}`,
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discountType: item.discountType,
      discountValue: item.discountValue,
      taxRate: item.taxRate,
      lineTotal,
      taxableAmount,
      taxAmount: lineTotal - taxableAmount,
    };
  });

  const calculation: InvoiceCalculationResult = {
    items: items.map((item) => ({
      id: item.id,
      description: item.description,
      quantity: toNumber(item.quantity),
      unitPrice: toNumber(item.unitPrice),
      discountAmount: 0,
      taxableAmount: item.taxableAmount,
      taxRate: toNumber(item.taxRate),
      taxAmount: item.taxAmount,
      totalAmount: item.lineTotal,
    })),
    subtotal: toNumber(data.subtotal),
    discountAmount: toNumber(data.globalDiscount),
    taxAmount: toNumber(data.taxAmount),
    shippingAmount: toNumber(data.shippingAmount),
    totalAmount: toNumber(data.totalAmount),
    paidAmount: toNumber(data.depositPaid),
    remainingBalance: toNumber(data.balanceDue),
    isValid: true,
    issues: [],
  };

  const invoice: Invoice = {
    id: data.id,
    invoiceNumber: data.invoiceNumber,
    currency: data.currency,
    issuedAt: data.issuedAt,
    dueAt: data.dueAt,
    sender: {
      name: data.senderName || data.organization.name,
      email: data.senderEmail ?? undefined,
      phone: data.senderPhone ?? undefined,
      address: data.senderAddress ?? undefined,
      logoUrl: data.senderLogoUrl ?? undefined,
      tagline: data.brandTagline ?? undefined,
    },
    client: {
      name: data.clientName,
      company: data.clientCompany ?? undefined,
    },
    items: items.map((item) => ({
      id: item.id,
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discountType: item.discountType,
      discountValue: item.discountValue,
      taxRate: item.taxRate,
    })),
    paidAmount: data.depositPaid,
    notes: data.notes ?? undefined,
    paymentTerms: data.paymentTerms ?? undefined,
    appearance: parseAppearance(data.appearance),
    theme: {
      template: data.templateKey,
      fontPreset: data.fontKey,
      accentColor: data.accentColor,
    },
  };

  const taxBase = calculation.subtotal - calculation.discountAmount;
  const model: InvoicePreviewModel = {
    invoiceNumber: data.invoiceNumber,
    poNumber: "",
    issuedAt: data.issuedAt,
    dueAt: data.dueAt,
    currency: data.currency,
    sender: invoice.sender,
    client: invoice.client,
    items: items.map((item) => ({
      id: item.id,
      description: item.description,
      subDescription: "",
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      amount: item.lineTotal,
    })),
    subtotal: calculation.subtotal,
    taxRate: taxBase > 0 ? calculation.taxAmount / taxBase : 0,
    discountAmount: calculation.discountAmount,
    taxAmount: calculation.taxAmount,
    shippingAmount: calculation.shippingAmount,
    totalAmount: calculation.totalAmount,
    paidAmount: calculation.paidAmount,
    remainingBalance: calculation.remainingBalance,
    discountType: calculation.discountAmount > 0 ? "FIXED" : "NONE",
    discountValue: calculation.discountAmount > 0 ? calculation.discountAmount : 0,
    notes: data.notes ?? "",
    paymentTerms: data.paymentTerms ?? "",
    paymentMethod: "",
  };

  return { invoice, calculation, model };
}

export default function PublicInvoiceView({ token, openPdf = false, startPayment = false, paymentResult }: PublicInvoiceViewProps) {
  const [data, setData] = useState<PublicInvoiceDetail | null>(null);
  const [error, setError] = useState("");
  // While the PDF is being made, a loading screen covers the page, so the
  // invoice page never flashes before the PDF opens.
  const [pdfFailed, setPdfFailed] = useState(false);
  const showPdfLoader = openPdf && !pdfFailed && !error;
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
  const autoPayStarted = useRef(false);
  const payable = Boolean(
    data && data.status !== "PAID" && data.status !== "CANCELLED" && Number(data.balanceDue) > 0,
  );

  async function payNow() {
    if (paying) return;
    setPaying(true);
    setPayError("");
    try {
      window.location.assign(await createPublicPayment(token));
    } catch (payFailure) {
      setPayError(payFailure instanceof Error ? payFailure.message : "Payment could not be started.");
      setPaying(false);
    }
  }

  useEffect(() => {
    if (startPayment && payable && !autoPayStarted.current) {
      autoPayStarted.current = true;
      void payNow();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startPayment, payable]);

  // Back from Safepay: the webhook marks the invoice paid moments later, so look again shortly.
  useEffect(() => {
    if (paymentResult !== "success") return;
    const timer = window.setTimeout(() => {
      getPublicInvoice(token).then(setData).catch(() => undefined);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [paymentResult, token]);

  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    getPublicInvoice(token)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "This invoice link could not be opened.",
        );
      });
    return () => {
      active = false;
    };
  }, [token]);

  if (error) {
    return (
      <main className={styles.page}>
        <div className={styles.card} role="alert">
          <p className={styles.eyebrow}>Invoice link</p>
          <h1>This invoice is unavailable</h1>
          <p>{error}</p>
        </div>
      </main>
    );
  }

  const pdfLoader = showPdfLoader ? (
    <div className={styles.pdfLoader} role="status" aria-live="polite">
      <span className={styles.pdfSpinner} aria-hidden="true" />
      <p>Opening your invoice PDF…</p>
    </div>
  ) : null;

  if (!data) {
    return pdfLoader ?? <PublicInvoiceSkeleton />;
  }

  const preview = buildPreview(data);

  return (
    <main className={styles.page}>
      {pdfLoader}
      <div className={styles.card}>
        <div className={styles.header}>
          <div>
            <p className={styles.eyebrow}>Shared invoice</p>
            <h1>{data.invoiceNumber}</h1>
          </div>
          <span className={`${styles.status} ${styles[data.status.toLowerCase()]}`}>
            {data.status}
          </span>
        </div>
        {data.status === "CANCELLED" ? (
          <p className={styles.notice}>
            This invoice has been cancelled and should not be paid.
          </p>
        ) : null}
        {data.status === "PAID" ? (
          <p className={styles.notice}>This invoice has been paid.</p>
        ) : paymentResult === "success" ? (
          <p className={styles.notice} role="status">Payment received. Confirming it with the bank…</p>
        ) : paymentResult === "cancelled" ? (
          <p className={styles.notice} role="status">Payment was cancelled. You can try again.</p>
        ) : null}
        {payable && paymentResult !== "success" ? (
          <div className={styles.payRow}>
            <button type="button" className={styles.payButton} onClick={() => void payNow()} disabled={paying}>
              {paying ? "Opening secure checkout…" : "Pay Now"}
            </button>
            {payError ? <p className={styles.payError} role="alert">{payError}</p> : null}
          </div>
        ) : null}
      </div>
      <InvoicePreview
        invoice={preview.invoice}
        calculation={preview.calculation}
        light
        previewModel={preview.model}
        autoOpenPdf={openPdf}
        onAutoOpenPdfError={() => setPdfFailed(true)}
        bankDetails={data.bankDetails}
        getPayUrl={payable ? async () => `${window.location.origin}/public/${encodeURIComponent(token)}?pay=1` : undefined}
        showShareActions={false}
        taxLabel="Tax"
        workspaceInitials={data.organization.name
          .split(/\s+/)
          .slice(0, 2)
          .map((word) => word[0] ?? "")
          .join("")
          .toUpperCase()}
      />
    </main>
  );
}
