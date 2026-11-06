"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { calculateInvoice } from "../../lib/invoice/calculations";
import type { Invoice } from "../../lib/invoice/types";
import InvoicePreview from "../invoices/InvoicePreview";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";
import { revealVariants } from "../../animations/variants/landing";

const initialInvoice: Invoice = {
  id: "landing-demo",
  invoiceNumber: "INV-DEMO-2042",
  currency: "USD",
  issuedAt: "2026-11-06",
  dueAt: "2026-11-20",
  sender: {
    name: "North Studio",
    email: "studio@example.test",
    phone: "",
    address: "48 Market Street, Portland",
  },
  client: {
    name: "Alex Morgan",
    email: "",
    phone: "",
    address: "",
  },
  items: [
    {
      id: "demo-design",
      description: "Design consultation",
      quantity: "2",
      unitPrice: "350",
    },
  ],
  taxRate: "0.08",
  discountType: "FIXED",
  discountValue: "25",
  shippingAmount: "12",
  paidAmount: "100",
  paymentTerms: "Payment due within 14 days.",
  notes: "Thank you for working with North Studio.",
};

function formatMoney(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export default function OneInvoice() {
  const [clientName, setClientName] = useState(initialInvoice.client.name);
  const [quantity, setQuantity] = useState("2");
  const [unitPrice, setUnitPrice] = useState("350");
  const reduceMotion = useReducedMotionPreference();

  const invoice = useMemo<Invoice>(
    () => ({
      ...initialInvoice,
      client: { ...initialInvoice.client, name: clientName },
      items: [
        {
          ...initialInvoice.items[0],
          quantity,
          unitPrice,
        },
      ],
    }),
    [clientName, quantity, unitPrice],
  );
  const calculation = useMemo(
    () =>
      calculateInvoice({
        items: invoice.items,
        taxRate: invoice.taxRate,
        discountType: invoice.discountType,
        discountValue: invoice.discountValue,
        shippingAmount: invoice.shippingAmount,
        paidAmount: invoice.paidAmount,
      }),
    [invoice],
  );

  return (
    <motion.section
      className="one-invoice-section"
      id="live-demo"
      aria-labelledby="live-demo-title"
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.12 }}
      variants={revealVariants}
    >
      <div className="delivery-copy">
        <p className="section-eyebrow">TRY THE LIVE PREVIEW</p>
        <h2 id="live-demo-title">Edit a detail. See the invoice respond.</h2>
        <p>
          This sample uses the same invoice calculation engine and A4 preview as
          the builder. Change the client, quantity, or price to see the document
          and balance update together.
        </p>
        <div className="demo-controls">
          <div className="demo-field">
            <label htmlFor="demo-client-name">Client name</label>
            <input
              id="demo-client-name"
              type="text"
              value={clientName}
              onChange={(event) => setClientName(event.currentTarget.value)}
              autoComplete="off"
            />
          </div>
          <div className="demo-field-pair">
            <div className="demo-field">
              <label htmlFor="demo-quantity">Quantity</label>
              <input
                id="demo-quantity"
                type="number"
                min="0.0001"
                step="1"
                inputMode="decimal"
                value={quantity}
                onChange={(event) => setQuantity(event.currentTarget.value)}
              />
            </div>
            <div className="demo-field">
              <label htmlFor="demo-unit-price">Unit price (USD)</label>
              <input
                id="demo-unit-price"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={unitPrice}
                onChange={(event) => setUnitPrice(event.currentTarget.value)}
              />
            </div>
          </div>
          <output className="demo-total" aria-live="polite" aria-atomic="true">
            <span>Invoice total</span>
            <strong>{formatMoney(calculation.totalAmount, invoice.currency)}</strong>
          </output>
        </div>
        <p className="demo-disclosure">
          Sample details are for demonstration only. Your own invoice draft is
          kept in this tab and is not saved automatically.
        </p>
        <Link className="demo-create-link" href="/create">
          Make your own invoice <span aria-hidden="true">↗</span>
        </Link>
      </div>

      <div className="live-demo-preview" aria-label="Interactive A4 invoice preview">
        <InvoicePreview
          invoice={invoice}
          calculation={calculation}
          showShareActions={false}
        />
      </div>
    </motion.section>
  );
}
