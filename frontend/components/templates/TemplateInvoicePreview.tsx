"use client";

import { useMemo } from "react";
import { calculateInvoice } from "../../lib/invoice/calculations";
import { getTemplateSchema } from "../../lib/invoice/templateSchemas";
import type { InvoiceTemplateId } from "../../lib/invoice/theme";
import type { Invoice } from "../../lib/invoice/types";
import InvoicePreview from "../invoices/InvoicePreview";
import styles from "./TemplateInvoicePreview.module.css";

interface TemplateInvoicePreviewProps {
  templateId: InvoiceTemplateId;
  workspaceName: string;
  brandTagline: string;
  workspaceInitials: string;
  accentColor?: string;
}

const SAMPLE_ITEMS: Invoice["items"] = [
  {
    id: "sample-brand-strategy",
    description: "Brand strategy workshop",
    quantity: 1,
    unitPrice: 500,
  },
  {
    id: "sample-visual-identity",
    description: "Visual identity refinements",
    quantity: 3,
    unitPrice: 120,
  },
];

export default function TemplateInvoicePreview({
  templateId,
  workspaceName,
  brandTagline,
  workspaceInitials,
  accentColor,
}: TemplateInvoicePreviewProps) {
  const schema = getTemplateSchema(templateId);
  const invoice = useMemo<Invoice>(
    () => ({
      id: `template-preview-${templateId}`,
      invoiceNumber: "INV#13",
      currency: "USD",
      issuedAt: "2026-11-01",
      dueAt: "2026-11-14",
      sender: {
        name: workspaceName || "Jackson Studio",
        tagline: brandTagline || "Design with purpose.",
        email: "hello@jackson.studio",
        address: "18 Market Street\nSan Francisco, CA 94103",
      },
      client: {
        name: "Olivia Rhye",
        email: "olivia@rhye.design",
        address: "18 Market Street\nSan Francisco, CA 94103",
      },
      items: templateId === "classic" ? SAMPLE_ITEMS.slice(0, 1) : SAMPLE_ITEMS,
      taxRate: 0,
      discountType: "NONE",
      discountValue: 0,
      shippingAmount: 0,
      paidAmount: 0,
      notes:
        templateId === "studio"
          ? ""
          : "Thank you for trusting Jackson Studio with your brand.",
      paymentTerms: "Net 14 days",
      paymentMethod: "Bank transfer",
      theme: {
        template: templateId,
        fontPreset: schema.defaultFontPreset,
        accentColor: accentColor || schema.defaultAccentColor,
      },
    }),
    [accentColor, brandTagline, schema.defaultAccentColor, schema.defaultFontPreset, templateId, workspaceName],
  );
  const calculation = useMemo(() => calculateInvoice(invoice), [invoice]);

  return (
    <div className={styles.thumbnail} aria-hidden="true">
      <InvoicePreview
        compact
        sectionClassName={styles.invoice}
        invoice={invoice}
        calculation={calculation}
        workspaceInitials={workspaceInitials}
        bankDetails={{ bankName: "Jackson Studio Bank", bankAccountNumber: "•••• 4821" }}
        showShareActions={false}
      />
    </div>
  );
}
