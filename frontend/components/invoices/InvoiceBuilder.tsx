"use client";

import { useMemo, useReducer, useState, type ChangeEvent, type ReactNode } from "react";
import { calculateInvoice } from "../../lib/invoice/calculations";
import type {
  ClientDetails,
  DiscountType,
  Invoice,
  SenderDetails,
} from "../../lib/invoice/types";
import {
  createInitialInvoiceBuilderState,
  invoiceBuilderReducer,
} from "./invoiceBuilderState";
import InvoicePreview from "./InvoicePreview";
import styles from "./InvoiceBuilder.module.css";

const CURRENCIES = [
  { code: "USD", label: "USD — US Dollar" },
  { code: "PKR", label: "PKR — Pakistani Rupee" },
  { code: "EUR", label: "EUR — Euro" },
  { code: "GBP", label: "GBP — British Pound" },
  { code: "CAD", label: "CAD — Canadian Dollar" },
  { code: "AUD", label: "AUD — Australian Dollar" },
] as const;

type TextControlProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "email" | "tel" | "date";
  autoComplete?: string;
  placeholder?: string;
  multiline?: boolean;
  invalidMessage?: string;
  hint?: string;
};

function TextControl({
  id,
  label,
  value,
  onChange,
  type = "text",
  autoComplete,
  placeholder,
  multiline = false,
  invalidMessage,
  hint,
}: TextControlProps) {
  const descriptionId = invalidMessage
    ? id + "-error"
    : hint
      ? id + "-hint"
      : undefined;
  const sharedProps = {
    id,
    name: id,
    value,
    autoComplete,
    placeholder,
    "aria-invalid": Boolean(invalidMessage),
    "aria-describedby": descriptionId,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange(event.currentTarget.value),
  };

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {multiline ? (
        <textarea {...sharedProps} rows={3} />
      ) : (
        <input {...sharedProps} type={type} />
      )}
      {invalidMessage ? (
        <span className={styles.fieldError} id={id + "-error"}>
          {invalidMessage}
        </span>
      ) : hint ? (
        <span className={styles.fieldHint} id={id + "-hint"}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}

type NumericControlProps = {
  id: string;
  label: string;
  value: string | number | null | undefined;
  onChange: (value: string) => void;
  min?: string;
  step?: string;
  suffix?: string;
  invalidMessage?: string;
};

function NumericControl({
  id,
  label,
  value,
  onChange,
  min = "0",
  step = "any",
  suffix,
  invalidMessage,
}: NumericControlProps) {
  const errorId = id + "-error";

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.inputWithSuffix}>
        <input
          id={id}
          name={id}
          type="text"
          inputMode="decimal"
          value={value ?? ""}
          min={min}
          step={step}
          aria-invalid={Boolean(invalidMessage)}
          aria-describedby={invalidMessage ? errorId : undefined}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
        {suffix ? <span aria-hidden="true">{suffix}</span> : null}
      </div>
      {invalidMessage ? (
        <span className={styles.fieldError} id={errorId}>
          {invalidMessage}
        </span>
      ) : null}
    </div>
  );
}

function SectionCard({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.card} aria-labelledby={"builder-section-" + number}>
      <div className={styles.cardHeading}>
        <span className={styles.stepNumber} aria-hidden="true">
          {number}
        </span>
        <h2 id={"builder-section-" + number}>{title}</h2>
      </div>
      {children}
    </section>
  );
}

function getIssue(
  issues: ReturnType<typeof calculateInvoice>["issues"],
  field: string,
): string | undefined {
  return issues.find((issue) => issue.field === field)?.message;
}

function describeIssueField(field: string): string {
  const itemMatch = /^items\.(\d+)\.(.+)$/.exec(field);
  if (itemMatch) {
    const itemNumber = Number(itemMatch[1]) + 1;
    const fieldName = itemMatch[2]?.replace(/[A-Z]/g, (letter) => " " + letter.toLowerCase());
    return "Item " + itemNumber + " " + fieldName;
  }

  const labels: Record<string, string> = {
    taxRate: "Tax rate",
    discountValue: "Discount",
    shippingAmount: "Shipping",
    paidAmount: "Paid amount",
  };
  return labels[field] ?? field;
}

function formatMoney(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 4,
    }).format(value);
  } catch {
    return currency + " " + value.toFixed(2);
  }
}

export default function InvoiceBuilder() {
  const [isPdfExporting, setIsPdfExporting] = useState(false);
  const [state, dispatch] = useReducer(
    invoiceBuilderReducer,
    undefined,
    createInitialInvoiceBuilderState,
  );
  const invoice = state.invoice;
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
    [
      invoice.items,
      invoice.taxRate,
      invoice.discountType,
      invoice.discountValue,
      invoice.shippingAmount,
      invoice.paidAmount,
    ],
  );
  const dateIssue =
    invoice.issuedAt && invoice.dueAt && invoice.dueAt < invoice.issuedAt
      ? "Due date must be on or after the issue date."
      : undefined;

  function updateSender<K extends keyof SenderDetails>(
    key: K,
    value: SenderDetails[K],
  ) {
    dispatch({ type: "sender.patch", patch: { [key]: value } });
  }

  function updateClient<K extends keyof ClientDetails>(
    key: K,
    value: ClientDetails[K],
  ) {
    dispatch({ type: "client.patch", patch: { [key]: value } });
  }

  return (
    <main className={styles.builder}>
      <header className={styles.pageHeading}>
        <div>
          <p className={styles.eyebrow}>INVOICE STUDIO</p>
          <h1>Create an invoice</h1>
          <p className={styles.intro}>
            Add your details and line items. Totals update as you edit.
          </p>
        </div>
        <span className={styles.draftBadge}>
          <span aria-hidden="true" />
          Local draft
        </span>
      </header>

      <div className={styles.builderLayout}>
        <form className={styles.form} onSubmit={(event) => event.preventDefault()}>
          <fieldset className={styles.formFields} disabled={isPdfExporting}>
          <SectionCard number="01" title="Your business">
            <div className={styles.fieldGrid}>
              <TextControl
                id="sender-name"
                label="Business name"
                value={invoice.sender.name}
                autoComplete="organization"
                placeholder="Your business name"
                onChange={(value) => updateSender("name", value)}
              />
              <TextControl
                id="sender-email"
                label="Email address"
                type="email"
                autoComplete="email"
                value={invoice.sender.email ?? ""}
                placeholder="you@business.com"
                onChange={(value) => updateSender("email", value)}
              />
              <TextControl
                id="sender-phone"
                label="Phone number"
                type="tel"
                autoComplete="tel"
                value={invoice.sender.phone ?? ""}
                placeholder="+1 555 0100"
                onChange={(value) => updateSender("phone", value)}
              />
              <TextControl
                id="sender-address"
                label="Business address"
                value={invoice.sender.address ?? ""}
                autoComplete="street-address"
                placeholder="Street, city, country"
                multiline
                onChange={(value) => updateSender("address", value)}
              />
            </div>
          </SectionCard>

          <SectionCard number="02" title="Bill to">
            <div className={styles.fieldGrid}>
              <TextControl
                id="client-name"
                label="Client name"
                value={invoice.client.name}
                autoComplete="name"
                placeholder="Client or contact name"
                onChange={(value) => updateClient("name", value)}
              />
              <TextControl
                id="client-email"
                label="Email address"
                type="email"
                autoComplete="email"
                value={invoice.client.email ?? ""}
                placeholder="client@company.com"
                onChange={(value) => updateClient("email", value)}
              />
              <TextControl
                id="client-phone"
                label="Phone number"
                type="tel"
                autoComplete="tel"
                value={invoice.client.phone ?? ""}
                placeholder="+1 555 0199"
                onChange={(value) => updateClient("phone", value)}
              />
              <TextControl
                id="client-address"
                label="Client address"
                value={invoice.client.address ?? ""}
                autoComplete="street-address"
                placeholder="Street, city, country"
                multiline
                onChange={(value) => updateClient("address", value)}
              />
            </div>
          </SectionCard>

          <SectionCard number="03" title="Invoice information">
            <div className={styles.fieldGrid}>
              <TextControl
                id="invoice-number"
                label="Invoice number"
                value={invoice.invoiceNumber}
                onChange={(value) =>
                  dispatch({ type: "invoice.patch", patch: { invoiceNumber: value } })
                }
              />
              <div className={styles.field}>
                <label htmlFor="invoice-currency">Currency</label>
                <select
                  id="invoice-currency"
                  name="currency"
                  value={invoice.currency}
                  onChange={(event) =>
                    dispatch({
                      type: "invoice.patch",
                      patch: { currency: event.currentTarget.value },
                    })
                  }
                >
                  {CURRENCIES.map((currency) => (
                    <option value={currency.code} key={currency.code}>
                      {currency.label}
                    </option>
                  ))}
                </select>
              </div>
              <TextControl
                id="invoice-issued-at"
                label="Issue date"
                type="date"
                value={invoice.issuedAt}
                invalidMessage={dateIssue}
                onChange={(value) =>
                  dispatch({ type: "invoice.patch", patch: { issuedAt: value } })
                }
              />
              <TextControl
                id="invoice-due-at"
                label="Due date"
                type="date"
                value={invoice.dueAt}
                invalidMessage={dateIssue}
                onChange={(value) =>
                  dispatch({ type: "invoice.patch", patch: { dueAt: value } })
                }
              />
            </div>
          </SectionCard>

          <SectionCard number="04" title="Items">
            <div className={styles.itemsHeader} aria-hidden="true">
              <span>Description</span>
              <span>Qty</span>
              <span>Unit price</span>
              <span>Line total</span>
              <span />
            </div>
            <div className={styles.itemList}>
              {invoice.items.map((item, index) => {
                const quantityIssue = getIssue(
                  calculation.issues,
                  "items." + index + ".quantity",
                );
                const priceIssue = getIssue(
                  calculation.issues,
                  "items." + index + ".unitPrice",
                );
                const calculatedItem = calculation.items[index];

                return (
                  <div className={styles.itemRow} key={item.id}>
                    <TextControl
                      id={"item-" + item.id + "-description"}
                      label={"Item " + (index + 1) + " description"}
                      value={item.description}
                      placeholder="Describe the work or product"
                      onChange={(value) =>
                        dispatch({
                          type: "item.patch",
                          id: item.id,
                          patch: { description: value },
                        })
                      }
                    />
                    <NumericControl
                      id={"item-" + item.id + "-quantity"}
                      label={"Item " + (index + 1) + " quantity"}
                      value={item.quantity}
                      min="0.0001"
                      step="0.0001"
                      invalidMessage={quantityIssue}
                      onChange={(value) =>
                        dispatch({
                          type: "item.patch",
                          id: item.id,
                          patch: { quantity: value },
                        })
                      }
                    />
                    <NumericControl
                      id={"item-" + item.id + "-unit-price"}
                      label={"Item " + (index + 1) + " unit price"}
                      value={item.unitPrice}
                      suffix={invoice.currency}
                      step="0.0001"
                      invalidMessage={priceIssue}
                      onChange={(value) =>
                        dispatch({
                          type: "item.patch",
                          id: item.id,
                          patch: { unitPrice: value },
                        })
                      }
                    />
                    <output
                      className={styles.lineTotal}
                      aria-label={"Item " + (index + 1) + " line total"}
                    >
                      {formatMoney(calculatedItem?.totalAmount ?? 0, invoice.currency)}
                    </output>
                    <button
                      className={styles.removeItem}
                      type="button"
                      aria-label={"Remove item " + (index + 1)}
                      onClick={() => dispatch({ type: "item.remove", id: item.id })}
                    >
                      <span aria-hidden="true">−</span>
                    </button>
                  </div>
                );
              })}
            </div>
            <button
              className={styles.addItem}
              type="button"
              onClick={() => dispatch({ type: "item.add" })}
            >
              <span aria-hidden="true">+</span> Add line item
            </button>
          </SectionCard>

          <SectionCard number="05" title="Additional charges">
            <div className={styles.fieldGrid}>
              <div className={styles.field}>
                <label htmlFor="invoice-discount-type">Discount type</label>
                <select
                  id="invoice-discount-type"
                  name="discountType"
                  value={invoice.discountType ?? "NONE"}
                  onChange={(event) =>
                    dispatch({
                      type: "invoice.patch",
                      patch: { discountType: event.currentTarget.value as DiscountType },
                    })
                  }
                >
                  <option value="NONE">No discount</option>
                  <option value="PERCENTAGE">Percentage</option>
                  <option value="FIXED">Fixed amount</option>
                </select>
              </div>
              <NumericControl
                id="invoice-discount-value"
                label={
                  invoice.discountType === "PERCENTAGE"
                    ? "Discount percentage"
                    : "Discount amount"
                }
                value={invoice.discountValue}
                suffix={invoice.discountType === "PERCENTAGE" ? "%" : invoice.currency}
                step="0.0001"
                invalidMessage={getIssue(calculation.issues, "discountValue")}
                onChange={(value) =>
                  dispatch({ type: "invoice.patch", patch: { discountValue: value } })
                }
              />
              <NumericControl
                id="invoice-tax-rate"
                label="Tax rate (0.20 = 20%)"
                value={invoice.taxRate}
                step="0.000001"
                invalidMessage={getIssue(calculation.issues, "taxRate")}
                onChange={(value) =>
                  dispatch({ type: "invoice.patch", patch: { taxRate: value } })
                }
              />
              <NumericControl
                id="invoice-shipping"
                label="Shipping"
                value={invoice.shippingAmount}
                suffix={invoice.currency}
                step="0.0001"
                invalidMessage={getIssue(calculation.issues, "shippingAmount")}
                onChange={(value) =>
                  dispatch({ type: "invoice.patch", patch: { shippingAmount: value } })
                }
              />
              <NumericControl
                id="invoice-paid"
                label="Paid amount"
                value={invoice.paidAmount}
                suffix={invoice.currency}
                step="0.0001"
                invalidMessage={getIssue(calculation.issues, "paidAmount")}
                onChange={(value) =>
                  dispatch({ type: "invoice.patch", patch: { paidAmount: value } })
                }
              />
            </div>
          </SectionCard>
          </fieldset>
        </form>

        <aside className={styles.summary} aria-labelledby="invoice-summary-title">
          <div className={styles.summaryHeading}>
            <div>
              <p className={styles.eyebrow}>LIVE TOTALS</p>
              <h2 id="invoice-summary-title">Invoice summary</h2>
            </div>
            <span className={styles.currencyBadge}>{invoice.currency}</span>
          </div>

          {!calculation.isValid ? (
            <div className={styles.validationPanel} role="alert">
              <strong>Check these values</strong>
              <ul>
                {calculation.issues.map((issue, index) => (
                  <li key={issue.field + "-" + index}>
                    <span>{describeIssueField(issue.field)}:</span> {issue.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {dateIssue ? (
            <p className={styles.dateError} role="alert">
              {dateIssue}
            </p>
          ) : null}

          <dl className={styles.totals} aria-live="polite" aria-atomic="true">
            <div>
              <dt>Subtotal</dt>
              <dd>{formatMoney(calculation.subtotal, invoice.currency)}</dd>
            </div>
            <div>
              <dt>Discount</dt>
              <dd>−{formatMoney(calculation.discountAmount, invoice.currency)}</dd>
            </div>
            <div>
              <dt>Tax</dt>
              <dd>{formatMoney(calculation.taxAmount, invoice.currency)}</dd>
            </div>
            <div>
              <dt>Shipping</dt>
              <dd>{formatMoney(calculation.shippingAmount, invoice.currency)}</dd>
            </div>
            <div className={styles.totalRow}>
              <dt>Total</dt>
              <dd>{formatMoney(calculation.totalAmount, invoice.currency)}</dd>
            </div>
            <div>
              <dt>Paid</dt>
              <dd>−{formatMoney(calculation.paidAmount, invoice.currency)}</dd>
            </div>
            <div className={styles.balanceRow}>
              <dt>Remaining balance</dt>
              <dd>{formatMoney(calculation.remainingBalance, invoice.currency)}</dd>
            </div>
          </dl>

          <p className={styles.summaryNote}>
            Totals recalculate automatically as you edit the invoice.
          </p>
        </aside>
      </div>

      <InvoicePreview
        invoice={invoice}
        calculation={calculation}
        onExportStateChange={setIsPdfExporting}
      />
    </main>
  );
}
