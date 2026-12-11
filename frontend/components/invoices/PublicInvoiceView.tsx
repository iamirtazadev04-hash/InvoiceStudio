"use client";

import { parseAppearance } from "../../lib/invoice/appearance";
import { useEffect, useState } from "react";
import {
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

export default function PublicInvoiceView({ token }: PublicInvoiceViewProps) {
  const [data, setData] = useState<PublicInvoiceDetail | null>(null);
  const [error, setError] = useState("");
  const [openPdf, setOpenPdf] = useState(false);

  useEffect(() => {
    setOpenPdf(new URLSearchParams(window.location.search).get("pdf") === "1");
  }, []);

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

  if (!data) {
    return <PublicInvoiceSkeleton />;
  }

  const preview = buildPreview(data);

  return (
    <main className={styles.page}>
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
        ) : null}
      </div>
      <InvoicePreview
        invoice={preview.invoice}
        calculation={preview.calculation}
        previewModel={preview.model}
        autoOpenPdf={openPdf}
        bankDetails={data.bankDetails}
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
