"use client";

import { useEffect, useMemo, useReducer, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createInvoice, forwardInvoice, type CreateInvoiceInput } from "../../lib/api/invoices";
import { getAccessToken, getValidAccessToken } from "../../lib/auth/auth-api";
import { calculateInvoice } from "../../lib/invoice/calculations";
import { formatCurrencyAmount, SUPPORTED_CURRENCIES } from "../../lib/format/currency";
import {
  getGalleryTemplateAccent,
  getInvoiceTemplateBaseLayout,
  isInvoiceTemplateId,
  type InvoiceTemplateId,
} from "../../lib/invoice/theme";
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
import {
  clearGuestInvoiceDraft,
  readGuestInvoiceDraft,
  saveGuestInvoiceDraft,
  type GuestInvoiceDraft,
} from "../../lib/invoice/guestInvoiceDraft";
import InvoicePreview from "./InvoicePreview";
import styles from "./InvoiceBuilder.module.css";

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

const TEMPLATE_CHOICES: { id: InvoiceTemplateId; label: string; description: string }[] = [
  { id: "classic", label: "Classic", description: "Clean and familiar" },
  { id: "minimal", label: "Minimal", description: "Simple and spacious" },
  { id: "studio", label: "Modern", description: "Bold brand header" },
  { id: "executive", label: "Executive", description: "Polished editorial" },
];
const COVER_CHOICES: { id: InvoiceTemplateId; label: string; color: string; background: string }[] = [
  { id: "minimal-blue-geometric", label: "Blue", color: "#185abc", background: "linear-gradient(145deg,#10243d 0 45%,#2365a9 46% 72%,#8db6d9 73%)" },
  { id: "classic-forest-green", label: "Forest", color: "#26734d", background: "linear-gradient(135deg,#102a22,#287653 55%,#adc3a2)" },
  { id: "classic-purple", label: "Violet", color: "#8052a4", background: "linear-gradient(135deg,#241a38,#7750a8 56%,#d0b3d7)" },
  { id: "classic-black", label: "Charcoal", color: "#333333", background: "linear-gradient(135deg,#111,#454545 55%,#aaa)" },
  { id: "minimal-beige", label: "Sand", color: "#b69b73", background: "linear-gradient(135deg,#4b4033,#b69b73 56%,#eadfc9)" },
  { id: "modern-teal", label: "Teal", color: "#147d79", background: "linear-gradient(135deg,#153f48,#169a91 56%,#c5d8b1)" },
];
const ACCENT_CHOICES = ["#185abc", "#e5484d", "#8b5cf6", "#198754", "#e58b1a", "#0e7490", "#171615"];
const PAYMENT_CHOICES = ["Cash App", "Venmo", "PayPal", "Zelle", "Wire Transfer", "Bank Transfer", "ACH", "Check"];

function formatMoney(value: number, currency: string): string {
  return formatCurrencyAmount(value, currency);
}

function normalizePhone(value?: string): string | undefined {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return undefined;
  const digits = trimmed.replace(/\D/g, "");
  return trimmed.startsWith("+") && digits ? `+${digits}` : trimmed;
}

export default function InvoiceBuilder() {
  const router = useRouter();
  const searchParams = useSearchParams() ?? new URLSearchParams();
  const resumeDraft = searchParams.get("resume") === "1";
  const requestedTemplate = searchParams.get("template");
  const initialTemplate = !resumeDraft && isInvoiceTemplateId(requestedTemplate)
    ? requestedTemplate
    : undefined;
  const [isPdfExporting, setIsPdfExporting] = useState(false);
  const [isPreviewExpanded, setIsPreviewExpanded] = useState(Boolean(initialTemplate));
  const [bankDetails, setBankDetails] = useState<Record<string, string>>({});
  const [acceptedPaymentMethods, setAcceptedPaymentMethods] = useState<string[]>([]);
  const [logoUploadError, setLogoUploadError] = useState("");
  const [isSubmittingInvoice, setIsSubmittingInvoice] = useState(false);
  const [invoiceActionError, setInvoiceActionError] = useState("");
  const [pendingInvoiceId, setPendingInvoiceId] = useState<string>();
  const hasResumedRef = useRef(false);
  const submittingRef = useRef(false);
  const [state, dispatch] = useReducer(
    invoiceBuilderReducer,
    initialTemplate,
    createInitialInvoiceBuilderState,
  );
  const invoice = state.invoice;
  const selectedTemplateLayout = getInvoiceTemplateBaseLayout(
    isInvoiceTemplateId(invoice.theme?.template) ? invoice.theme.template : "classic",
  );
  useEffect(() => {
    if (!isPreviewExpanded) return;
    const previousOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, [isPreviewExpanded]);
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
  const previewInvoice = {
    ...invoice,
    paymentMethod: [invoice.paymentMethod, acceptedPaymentMethods.length ? `Accepted: ${acceptedPaymentMethods.join(", ")}` : ""].filter(Boolean).join("\n"),
  };

  function toCreateInvoiceInput(draft: GuestInvoiceDraft): CreateInvoiceInput {
    const savedInvoice = draft.invoice;
    const items = savedInvoice.items
      .filter((item) => item.description.trim())
      .map((item) => ({
        description: item.description.trim(),
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
      }));
    const templateKey = isInvoiceTemplateId(savedInvoice.theme?.template)
      ? savedInvoice.theme.template
      : "classic";
    const notes = [
      savedInvoice.notes?.trim(),
      draft.acceptedPaymentMethods.length
        ? `Accepted payment methods: ${draft.acceptedPaymentMethods.join(", ")}`
        : "",
    ].filter(Boolean).join("\n");

    return {
      clientName: savedInvoice.client.name.trim(),
      clientEmail: savedInvoice.client.email?.trim() || undefined,
      clientPhone: normalizePhone(savedInvoice.client.phone),
      clientAddress: savedInvoice.client.address?.trim() || undefined,
      senderName: savedInvoice.sender.name.trim() || undefined,
      senderEmail: savedInvoice.sender.email?.trim() || undefined,
      senderPhone: normalizePhone(savedInvoice.sender.phone),
      senderAddress: savedInvoice.sender.address?.trim() || undefined,
      senderLogoUrl: savedInvoice.sender.logoUrl || undefined,
      currency: savedInvoice.currency,
      issueDate: savedInvoice.issuedAt,
      dueDate: savedInvoice.dueAt,
      templateKey,
      fontKey: savedInvoice.theme?.fontPreset ?? undefined,
      accentColor: savedInvoice.theme?.accentColor ?? undefined,
      brandTagline: savedInvoice.sender.tagline ?? undefined,
      taxRate: Number(savedInvoice.taxRate || 0),
      globalDiscountType: savedInvoice.discountType ?? "NONE",
      globalDiscountValue: Number(savedInvoice.discountValue || 0),
      shippingAmount: Number(savedInvoice.shippingAmount || 0),
      depositPaid: Number(savedInvoice.paidAmount || 0),
      notes: notes || undefined,
      paymentTerms: savedInvoice.paymentTerms?.trim() || undefined,
      paymentMethod: savedInvoice.paymentMethod?.trim() || undefined,
      bankDetails: Object.keys(draft.bankDetails).length
        ? draft.bankDetails
        : undefined,
      items,
    };
  }

  function validateInvoiceAction(action: "save" | "send"): string | null {
    if (!invoice.sender.name.trim()) return "Enter your business name before saving.";
    if (!invoice.client.name.trim()) return "Enter a client name before saving.";
    if (!invoice.issuedAt || !invoice.dueAt) return "Enter both invoice dates before saving.";
    if (dateIssue) return dateIssue;
    for (const [label, email] of [
      ["business", invoice.sender.email],
      ["client", invoice.client.email],
    ] as const) {
      if (email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return `Enter a valid ${label} email address before saving.`;
      }
    }
    if (!invoice.items.some((item) => item.description.trim())) {
      return "Add at least one described line item before saving.";
    }
    if (!calculation.isValid) return "Fix the highlighted invoice values before saving.";
    if (action === "send") {
      const email = invoice.client.email?.trim() ?? "";
      if (!email) return "Enter the client's email address before sending.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return "Enter a valid client email address before sending.";
      }
    }
    return null;
  }

  async function processInvoiceDraft(draft: GuestInvoiceDraft) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmittingInvoice(true);
    setInvoiceActionError("");
    try {
      let invoiceId = draft.createdInvoiceId ?? pendingInvoiceId;
      if (!invoiceId) {
        const created = await createInvoice(toCreateInvoiceInput(draft));
        invoiceId = created.id;
        setPendingInvoiceId(invoiceId);
        saveGuestInvoiceDraft({ ...draft, createdInvoiceId: invoiceId });
      }

      if (draft.action === "send") {
        await forwardInvoice(invoiceId);
      }

      clearGuestInvoiceDraft();
      setPendingInvoiceId(undefined);
      router.replace("/dashboard");
    } catch (error) {
      setInvoiceActionError(
        error instanceof Error ? error.message : "The invoice could not be saved. Please try again.",
      );
    } finally {
      submittingRef.current = false;
      setIsSubmittingInvoice(false);
    }
  }

  async function handleInvoiceAction(action: "save" | "send") {
    const validationError = validateInvoiceAction(action);
    if (validationError) {
      setInvoiceActionError(validationError);
      return;
    }

    const draft: GuestInvoiceDraft = {
      invoice,
      bankDetails,
      acceptedPaymentMethods,
      action,
    };
    setInvoiceActionError("");

    let token = getAccessToken();
    if (!token) {
      try {
        token = await getValidAccessToken();
      } catch {
        token = null;
      }
    }
    if (!token) {
      try {
        saveGuestInvoiceDraft(draft);
        router.push(`/login?next=${encodeURIComponent("/create?resume=1")}`);
      } catch (error) {
        setInvoiceActionError(
          error instanceof Error ? error.message : "The draft could not be saved in this browser.",
        );
      }
      return;
    }

    try {
      saveGuestInvoiceDraft(draft);
      await processInvoiceDraft(draft);
    } catch (error) {
      setInvoiceActionError(
        error instanceof Error ? error.message : "The draft could not be saved in this browser.",
      );
    }
  }

  useEffect(() => {
    if (resumeDraft && !hasResumedRef.current) {
      setIsPreviewExpanded(false);
      hasResumedRef.current = true;
      try {
        const draft = readGuestInvoiceDraft();
        if (!draft) {
          setInvoiceActionError("Your saved invoice draft could not be found. Please create it again.");
          return;
        }
        dispatch({ type: "restore", invoice: draft.invoice });
        setPendingInvoiceId(draft.createdInvoiceId);
        setBankDetails(draft.bankDetails);
        setAcceptedPaymentMethods(draft.acceptedPaymentMethods);
        void processInvoiceDraft(draft);
      } catch (error) {
        setInvoiceActionError(
          error instanceof Error ? error.message : "The saved invoice draft could not be restored.",
        );
      }
      return;
    }

    if (!resumeDraft && isInvoiceTemplateId(requestedTemplate)) {
      setIsPreviewExpanded(true);
      const accentColor = getGalleryTemplateAccent(requestedTemplate);
      dispatch({
        type: "invoice.patch",
        patch: {
          theme: {
            ...invoice.theme,
            template: requestedTemplate,
            ...(accentColor ? { accentColor } : {}),
          },
        },
      });
      return;
    }
    setIsPreviewExpanded(false);
  // The initial template is applied once; resumed drafts always take precedence.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeDraft, requestedTemplate]);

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
          <p className={styles.eyebrow}>Invoice XD</p>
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
              <div className={styles.field}>
                <label htmlFor="sender-logo">Business logo (PNG, JPG or WebP; max 512 KB)</label>
                <input
                  id="sender-logo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    if (!file) return;
                    if (file.size > 512 * 1024) {
                      setLogoUploadError("Choose a logo smaller than 512 KB.");
                      event.currentTarget.value = "";
                      return;
                    }
                    setLogoUploadError("");
                    const reader = new FileReader();
                    reader.onload = () => updateSender("logoUrl", String(reader.result));
                    reader.readAsDataURL(file);
                  }}
                />
                {logoUploadError ? <span className={styles.fieldError} role="alert">{logoUploadError}</span> : null}
                {invoice.sender.logoUrl ? (
                  <button type="button" className={styles.removeItem} onClick={() => { updateSender("logoUrl", ""); setLogoUploadError(""); }}>Remove logo</button>
                ) : null}
              </div>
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
              <TextControl id="invoice-po-number" label="PO / VAT number" value={invoice.poNumber ?? ""} placeholder="Optional reference" onChange={(value) => dispatch({ type: "invoice.patch", patch: { poNumber: value } })} />
              <div className={styles.field}>
                <label>Currency</label>
                <select
                  aria-label="Invoice currency"
                  value={invoice.currency}
                  onChange={(event) => dispatch({ type: "invoice.patch", patch: { currency: event.currentTarget.value } })}
                >
                  {SUPPORTED_CURRENCIES.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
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
          <SectionCard number="06" title="Notes & payment">
            <div className={styles.fieldGrid}>
              <TextControl id="invoice-payment-terms" label="Payment terms" value={invoice.paymentTerms ?? ""} placeholder="Due within 14 days" onChange={(value) => dispatch({ type: "invoice.patch", patch: { paymentTerms: value } })} />
              <TextControl id="invoice-payment-method" label="Payment instructions" value={invoice.paymentMethod ?? ""} placeholder="How should your client pay?" onChange={(value) => dispatch({ type: "invoice.patch", patch: { paymentMethod: value } })} />
              <TextControl id="invoice-notes" label="Notes & instructions" value={invoice.notes ?? ""} placeholder="Thank you for your business" multiline onChange={(value) => dispatch({ type: "invoice.patch", patch: { notes: value } })} />
              <div className={styles.field}>
                <label>Bank account details</label>
                {(["Account name", "Bank name", "Account number", "Routing / IBAN"] as const).map((label) => (
                  <input key={label} aria-label={label} placeholder={label} value={bankDetails[label] ?? ""} onChange={(event) => setBankDetails((current) => ({ ...current, [label]: event.currentTarget.value }))} />
                ))}
              </div>
            </div>
            <div className={styles.paymentMethods}>
              <strong>Accepted payment methods</strong>
              <div>{PAYMENT_CHOICES.map((method) => {
                const selected = acceptedPaymentMethods.includes(method);
                return <button key={method} type="button" aria-pressed={selected} className={selected ? styles.paymentMethodSelected : styles.paymentMethod} onClick={() => {
                  setAcceptedPaymentMethods((methods) => selected ? methods.filter((item) => item !== method) : [...methods, method]);
                }}>{method}</button>;
              })}</div>
            </div>
          </SectionCard>
          </fieldset>
        </form>

        <aside className={styles.previewColumn} aria-label="Invoice design and preview">
        <section className={styles.designPanel} aria-label="Invoice design options">
          <div className={styles.designPanelTitle}><span>Templates</span><span>Logo & style</span></div>
          <div className={styles.templateChoices}>
            {TEMPLATE_CHOICES.map((template) => {
              const selected = selectedTemplateLayout === template.id;
              return <button
                type="button"
                key={template.id}
                aria-pressed={selected}
                className={selected ? styles.templateChoiceSelected : styles.templateChoice}
                onClick={() => {
                  if (selected) return;
                  dispatch({ type: "invoice.patch", patch: { theme: { ...invoice.theme, template: template.id } } });
                  setIsPreviewExpanded(true);
                }}
              >
                <span className={styles.templateThumb} data-template={template.id} aria-hidden="true"><i /><i /><i /></span>
                <strong>{template.label}</strong><small>{template.description}</small>
              </button>;
            })}
          </div>
          <div className={styles.designOptions}>
            <label>Accent color</label>
            <div className={styles.swatches}>
              {ACCENT_CHOICES.map((color) => <button key={color} type="button" aria-label={`Use ${color} accent`} aria-pressed={invoice.theme?.accentColor === color} className={styles.swatch} style={{ backgroundColor: color }} onClick={() => dispatch({ type: "invoice.patch", patch: { theme: { ...invoice.theme, accentColor: color } } })} />)}
              <label className={styles.customColor} aria-label="Choose custom accent color"><input type="color" value={invoice.theme?.accentColor ?? "#185abc"} onChange={(event) => dispatch({ type: "invoice.patch", patch: { theme: { ...invoice.theme, accentColor: event.currentTarget.value } } })} /></label>
            </div>
          </div>
          <div className={styles.coverChoices}>
            <strong>Cover page</strong>
            <div>{COVER_CHOICES.map((cover) => <button type="button" key={cover.id} aria-label={`Use ${cover.label} cover style`} aria-pressed={invoice.theme?.template === cover.id} className={styles.coverChoice} style={{ background: cover.background }} onClick={() => dispatch({ type: "invoice.patch", patch: { theme: { ...invoice.theme, template: cover.id, accentColor: cover.color } } })}>{cover.label}</button>)}</div>
          </div>
        </section>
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
        <section className={styles.invoiceActions} aria-label="Save or send invoice">
          {invoiceActionError ? <p className={styles.actionError} role="alert">{invoiceActionError}</p> : null}
          <button
            className={styles.saveInvoiceButton}
            type="button"
            disabled={isSubmittingInvoice || isPdfExporting}
            onClick={() => void handleInvoiceAction("save")}
          >
            {isSubmittingInvoice ? "Saving invoice…" : "Save invoice"}
          </button>
          <button
            className={styles.sendInvoiceButton}
            type="button"
            disabled={isSubmittingInvoice || isPdfExporting}
            onClick={() => void handleInvoiceAction("send")}
          >
            {isSubmittingInvoice ? "Processing…" : "Send invoice"}
          </button>
        </section>
        <InvoicePreview
          invoice={previewInvoice}
          calculation={calculation}
          compact
          livePreviewOnly
          onExpand={() => setIsPreviewExpanded(true)}
          showShareActions={false}
          onExportStateChange={setIsPdfExporting}
          bankDetails={bankDetails}
        />
        </aside>
      </div>
      {isPreviewExpanded ? (
        <div className={styles.expandedPreview} role="dialog" aria-modal="true" aria-label="Expanded invoice preview">
          <button
            type="button"
            className={styles.closeExpandedPreview}
            aria-label="Close preview"
            title="Close preview"
            onClick={() => setIsPreviewExpanded(false)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
          <InvoicePreview invoice={previewInvoice} calculation={calculation} compact fitToViewport livePreviewOnly showShareActions={false} bankDetails={bankDetails} />
        </div>
      ) : null}
    </main>
  );
}
