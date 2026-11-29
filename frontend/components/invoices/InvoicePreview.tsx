"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { InvoiceCalculationResult } from "../../lib/invoice/calculations";
import {
  invoiceThemeStyle,
  isInvoiceTemplateId,
  resolveInvoiceTheme,
  type InvoiceThemeSelection,
} from "../../lib/invoice/theme";
import type { Invoice } from "../../lib/invoice/types";
import { getTemplateSchema, hasTemplateField } from "../../lib/invoice/templateSchemas";
import { formatUsdAmount } from "../../lib/format/usd";
import { ensureInvoiceFonts } from "./invoiceFontLoading";
import {
  createInvoicePdfBlob,
  downloadInvoiceElement,
  invoicePdfFilename,
} from "./invoicePdfExport";
import {
  createInvoicePreviewModel,
  type InvoicePreviewModel,
} from "./invoicePreviewModel";
import InvoiceShareActions from "./InvoiceShareActions";
import styles from "./InvoicePreview.module.css";

type InvoicePreviewProps = {
  invoice: Invoice;
  calculation: InvoiceCalculationResult;
  autoDownload?: boolean;
  fallbackTheme?: InvoiceThemeSelection;
  onExportStateChange?: (isExporting: boolean) => void;
  showShareActions?: boolean;
  compact?: boolean;
  sectionClassName?: string;
  taxLabel?: string;
  workspaceInitials?: string;
  onSendEmail?: () => Promise<{ sentTo: string; publicUrl: string; status: string }>;
  onGetPublicLink?: () => Promise<{ publicUrl: string }>;
  bankDetails?: Record<string, string> | null;
  previewModel?: InvoicePreviewModel;
};

type PrintState = "idle" | "preparing" | "dialog" | "error";
type PdfExportState = "idle" | "preparing" | "exporting" | "success" | "error";

const PRINT_BODY_CLASS = "invoice-print-active";
const PRINT_PREP_TIMEOUT_MS = 600;

function displayValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined || String(value).trim() === "") {
    return "—";
  }
  return String(value);
}

function formatDate(value: string): string {
  if (!value) return "—";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dateOnly ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatMoney(value: number, _currency: string): string {
  return formatUsdAmount(value);
}

function formatInputMoney(
  value: string | number | null | undefined,
  currency: string,
): string {
  if (value === null || value === undefined || String(value).trim() === "") {
    return "—";
  }
  const amount = Number(value);
  return Number.isFinite(amount) ? formatMoney(amount, currency) : String(value);
}

function createPrintName(invoiceNumber: string): string {
  const safeNumber = invoiceNumber.trim().replace(/[^\w.-]+/g, "-");
  return "Invoice-" + (safeNumber || "Draft");
}

const BANK_DETAIL_LABELS: Record<string, string> = {
  bankname: "Bank",
  bankaccountnumber: "Account",
  accountnumber: "Account",
  accountname: "Account name",
  accounttitle: "Account name",
  iban: "IBAN",
  swift: "SWIFT/BIC",
  swiftbic: "SWIFT/BIC",
  routingnumber: "Routing number",
  sortcode: "Sort code",
};

function bankDetailRows(details?: Record<string, string> | null): Array<[string, string]> {
  if (!details) return [];
  return Object.entries(details)
    .map(([key, value]) => {
      const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, "");
      const label =
        BANK_DETAIL_LABELS[normalizedKey] ??
        key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^[a-z]/, (letter) => letter.toUpperCase());
      return [label, String(value ?? "").trim()] as [string, string];
    })
    .filter(([, value]) => value.length > 0);
}

function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => resolve());
    });
  });
}

export default function InvoicePreview({
  invoice,
  calculation,
  autoDownload,
  fallbackTheme,
  onExportStateChange,
  showShareActions = true,
  compact = false,
  sectionClassName,
  taxLabel,
  workspaceInitials,
  onSendEmail,
  onGetPublicLink,
  bankDetails,
  previewModel,
}: InvoicePreviewProps) {
  const previewRef = useRef<HTMLElement | null>(null);
  const compactViewportRef = useRef<HTMLDivElement | null>(null);
  const [compactScale, setCompactScale] = useState(0.45);
  const previousTitle = useRef<string | null>(null);
  const exportLock = useRef(false);
  const [isPdfActionBusy, setIsPdfActionBusy] = useState(false);
  const [printState, setPrintState] = useState<PrintState>("idle");
  const [pdfExportState, setPdfExportState] = useState<PdfExportState>("idle");
  const [pdfExportError, setPdfExportError] = useState("");
  const [pdfExportStyle, setPdfExportStyle] = useState(false);

  const preview = previewModel ?? createInvoicePreviewModel(invoice, calculation);
  const selectedTemplate = isInvoiceTemplateId(invoice.theme?.template)
    ? invoice.theme.template
    : "classic";
  const selectedTemplateSchema = getTemplateSchema(selectedTemplate);
  const templateHasField = (name: string) => hasTemplateField(selectedTemplateSchema, name);
  const templateClass = styles[
    `paper${selectedTemplate[0].toUpperCase()}${selectedTemplate.slice(1)}` as keyof typeof styles
  ];
  const resolvedTheme = useMemo(
    () => resolveInvoiceTheme(invoice.theme, fallbackTheme),
    [invoice.theme, fallbackTheme],
  );
  const resolvedThemeStyle = useMemo(
    () => invoiceThemeStyle(resolvedTheme),
    [resolvedTheme],
  );

  useEffect(() => {
    if (!compact || !compactViewportRef.current) return;
    const viewport = compactViewportRef.current;
    const observer = new ResizeObserver(([entry]) => {
      setCompactScale(entry.contentRect.width / 794);
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [compact]);

  useEffect(() => {
    function finishPrint() {
      document.body.classList.remove(PRINT_BODY_CLASS);
      if (previousTitle.current !== null) {
        document.title = previousTitle.current;
        previousTitle.current = null;
      }
      setPrintState("idle");
    }

    window.addEventListener("afterprint", finishPrint);
    return () => {
      window.removeEventListener("afterprint", finishPrint);
      document.body.classList.remove(PRINT_BODY_CLASS);
      if (previousTitle.current !== null) {
        document.title = previousTitle.current;
      }
    };
  }, []);

  useEffect(() => {
    if (pdfExportState === "success" || pdfExportState === "error") {
      setPdfExportState("idle");
      setPdfExportError("");
    }
  }, [invoice, calculation]);

  // Auto-trigger PDF download when opened from the dashboard "Download PDF" action
  const autoDownloadTriggered = useRef(false);
  useEffect(() => {
    if (!autoDownload || autoDownloadTriggered.current) return;
    autoDownloadTriggered.current = true;
    // Small delay to let the preview render fully
    const timer = setTimeout(() => {
      handleDownloadPdf();
    }, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoDownload]);

  async function withPreparedPdf<T>(
    action: (element: HTMLElement) => Promise<T>,
  ): Promise<T> {
    if (exportLock.current) throw new Error("Another PDF action is already in progress.");
    if (!previewRef.current) throw new Error("The invoice preview is not ready.");

    exportLock.current = true;
    setIsPdfActionBusy(true);
    onExportStateChange?.(true);
    setPdfExportStyle(true);

    try {
      await nextPaint();

      const target = previewRef.current;
      if (!target) throw new Error("The invoice preview is not ready.");

      await ensureInvoiceFonts(target, resolvedTheme);
      await nextPaint();

      const images = Array.from(target.querySelectorAll("img"));
      await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
      await nextPaint();

      return await action(target);
    } finally {
      setPdfExportStyle(false);
      setIsPdfActionBusy(false);
      onExportStateChange?.(false);
      exportLock.current = false;
    }
  }

  async function handleDownloadPdf() {
    if (isPdfActionBusy) return;
    setPdfExportError("");
    setPdfExportState("preparing");
    try {
      await withPreparedPdf(async (target) => {
        setPdfExportState("exporting");
        await downloadInvoiceElement(
          target,
          invoicePdfFilename(invoice.invoiceNumber),
          { backgroundColor: resolvedTheme.pageBackground },
        );
      });
      setPdfExportState("success");
    } catch (error) {
      console.error("Could not export the invoice PDF.", error);
      setPdfExportError(
        error instanceof Error
          ? error.message
          : "PDF download failed. Please try again.",
      );
      setPdfExportState("error");
    }
  }

  async function createPdfFileForSharing(): Promise<File> {
    if (typeof File === "undefined") {
      throw new Error("This browser cannot create a shareable PDF file.");
    }
    const filename = invoicePdfFilename(invoice.invoiceNumber);
    return withPreparedPdf(async (target) => {
      const blob = await createInvoicePdfBlob(target, filename, {
        backgroundColor: resolvedTheme.pageBackground,
      });
      return new File([blob], filename, { type: "application/pdf" });
    });
  }

  async function handlePrint() {
    if (printState === "preparing" || !previewRef.current) return;

    const target = previewRef.current;
    setPrintState("preparing");

    const preparation = (async () => {
      await ensureInvoiceFonts(target, resolvedTheme).catch(() => undefined);
      const images = Array.from(target.querySelectorAll("img"));
      await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
    })();
    await Promise.race([
      preparation,
      new Promise<void>((resolve) =>
        window.setTimeout(resolve, PRINT_PREP_TIMEOUT_MS),
      ),
    ]);

    if (typeof window.print !== "function") {
      document.body.classList.remove(PRINT_BODY_CLASS);
      setPrintState("error");
      console.error("Printing is not available in this browser.");
      return;
    }

    previousTitle.current = document.title;
    document.title = createPrintName(invoice.invoiceNumber);
    document.body.classList.add(PRINT_BODY_CLASS);
    setPrintState("dialog");
    window.print();
  }

  const printMessage =
    printState === "preparing"
      ? "Preparing your A4 invoice…"
      : printState === "dialog"
        ? "In the print dialog, choose Save as PDF to download."
        : printState === "error"
          ? "Could not open printing. Try your browser’s Print command."
          : "";

  return (
    <section
      className={`${styles.previewSection}${compact ? ` ${styles.compactPreviewSection}` : ""}${sectionClassName ? ` ${sectionClassName}` : ""}`}
      aria-labelledby={compact ? undefined : "invoice-preview-title"}
      aria-label={compact ? `Invoice ${displayValue(preview.invoiceNumber)} preview` : undefined}
    >
      <div className={styles.previewToolbar}>
        <div>
          <p className={styles.eyebrow}>DOCUMENT PREVIEW</p>
          <h2 id={compact ? undefined : "invoice-preview-title"}>A4 invoice</h2>
        </div>
        <div className={styles.previewActions}>
          <button
            className={styles.printButton}
            type="button"
            onClick={handleDownloadPdf}
            disabled={isPdfActionBusy}
            aria-busy={isPdfActionBusy}
          >
            {pdfExportState === "preparing" || (isPdfActionBusy && pdfExportState === "idle")
              ? "Preparing…"
              : pdfExportState === "exporting"
                ? "Generating PDF…"
                : "Download PDF"}
          </button>
          <button
            className={styles.secondaryButton}
            type="button"
            onClick={handlePrint}
            disabled={printState === "preparing"}
            aria-busy={printState === "preparing"}
          >
            {printState === "preparing" ? "Preparing…" : "Print"}
          </button>
        </div>
      </div>
      <p className={styles.printInstructions}>
        Download the rendered invoice directly, or use Print to open your browser’s print dialog.
      </p>
      {showShareActions ? (
        <InvoiceShareActions
          invoice={invoice}
          calculation={calculation}
          createPdfFile={createPdfFileForSharing}
          onDownloadPdf={handleDownloadPdf}
          onSendEmail={onSendEmail}
          onGetPublicLink={onGetPublicLink}
        />
      ) : null}
      <p
        className={printState === "error" ? styles.printError : styles.printStatus}
        role={printState === "error" ? "alert" : "status"}
        aria-live="polite"
      >
        {printMessage}
      </p>
      <p
        className={pdfExportState === "error" ? styles.printError : styles.printStatus}
        role={pdfExportState === "error" ? "alert" : "status"}
        aria-live="polite"
      >
        {pdfExportState === "preparing"
          ? "Preparing the A4 invoice…"
          : pdfExportState === "exporting"
            ? "Generating and downloading the PDF…"
            : pdfExportState === "success"
              ? "PDF downloaded as " + invoicePdfFilename(invoice.invoiceNumber)
              : pdfExportState === "error"
                ? pdfExportError || "PDF download failed. Please try again."
                : ""}
      </p>

      <div className={styles.previewViewport} ref={compact ? compactViewportRef : undefined}>
        <div>
          <article
            ref={previewRef}
            className={`${styles.paper} ${templateClass}${pdfExportStyle ? ` ${styles.pdfExport}` : ""}${compact ? ` ${styles.compactPaper}` : ""}`}
            data-template={selectedTemplate}
            style={{ ...resolvedThemeStyle, ...(compact ? { transform: `scale(${compactScale})` } : {}) }}
            aria-label={"Invoice " + displayValue(preview.invoiceNumber)}
          >
            <header className={styles.documentHeader}>
              <div>
                <p className={styles.documentEyebrow}>INVOICE</p>
                <h3>{displayValue(preview.sender.name)}</h3>
                {templateHasField("brandTagline") && preview.sender.tagline ? <p>{preview.sender.tagline}</p> : null}
                {preview.sender.email ? <p>{preview.sender.email}</p> : null}
                {preview.sender.phone ? <p>{preview.sender.phone}</p> : null}
                {preview.sender.address ? (
                  <p className={styles.address}>{preview.sender.address}</p>
                ) : null}
              </div>
              {workspaceInitials ? (
                <div className={styles.documentMark} aria-hidden="true">
                  {workspaceInitials}
                </div>
              ) : null}
            </header>

            <div className={styles.invoiceTitleRow}>
              <h4>Invoice</h4>
              <strong>{displayValue(preview.invoiceNumber)}</strong>
            </div>

            <section className={styles.parties} aria-label="Invoice parties and dates">
              <div>
                <h5>Bill to</h5>
                <strong>{displayValue(preview.client.name)}</strong>
                {preview.client.company ? <p>{preview.client.company}</p> : null}
                {preview.client.email ? <p>{preview.client.email}</p> : null}
                {preview.client.phone ? <p>{preview.client.phone}</p> : null}
                {preview.client.address ? (
                  <p className={styles.address}>{preview.client.address}</p>
                ) : null}
              </div>
              <dl className={styles.invoiceDates}>
                <div>
                  <dt>Issue date</dt>
                  <dd suppressHydrationWarning>{formatDate(preview.issuedAt)}</dd>
                </div>
                <div>
                  <dt>Due date</dt>
                  <dd suppressHydrationWarning>{formatDate(preview.dueAt)}</dd>
                </div>
              </dl>
            </section>

            <table className={styles.itemsTable}>
              <thead>
                <tr>
                  <th scope="col">Description</th>
                  <th scope="col">Quantity</th>
                  <th scope="col">Unit price</th>
                  <th scope="col">Amount</th>
                </tr>
              </thead>
              <tbody>
                {preview.items.length > 0 ? (
                  preview.items.map((item) => (
                    <tr key={item.id}>
                      <th scope="row">
                        <span className={styles.itemDescription}>
                          {item.description.trim() || "⚠ Item name required"}
                        </span>
                        {item.subDescription ? (
                          <span className={styles.itemSubDescription}>
                            {item.subDescription}
                          </span>
                        ) : null}
                      </th>
                      <td>{displayValue(item.quantity)}</td>
                      <td>{formatInputMoney(item.unitPrice, preview.currency)}</td>
                      <td>{formatMoney(item.amount, preview.currency)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className={styles.emptyItems} colSpan={4}>
                      No invoice items added.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className={styles.documentBottom}>
              <div className={styles.documentNotes}>
                {templateHasField("paymentTerms") && preview.paymentTerms ? (
                  <section>
                    <h5>Payment terms</h5>
                    <p>{preview.paymentTerms}</p>
                  </section>
                ) : null}
                {templateHasField("notes") && preview.notes ? (
                  <section>
                    <h5>Notes</h5>
                    <p>{preview.notes}</p>
                  </section>
                ) : null}
                {templateHasField("bankDetails") && bankDetailRows(bankDetails).length > 0 ? (
                  <section>
                    <h5>Bank details</h5>
                    {bankDetailRows(bankDetails).map(([label, value], index) => (
                      <p key={`${label}-${index}`}>
                        <strong>{label}:</strong> {value}
                      </p>
                    ))}
                  </section>
                ) : null}
                {!preview.paymentTerms && !preview.notes && (!templateHasField("bankDetails") || bankDetailRows(bankDetails).length === 0) ? (
                  <p className={styles.thankYou}>Thank you for your business.</p>
                ) : null}
              </div>

              <dl className={styles.documentTotals}>
                <div>
                  <dt>Subtotal</dt>
                  <dd>{formatMoney(preview.subtotal, preview.currency)}</dd>
                </div>
                {templateHasField("globalDiscountValue") && preview.discountType && preview.discountType !== "NONE" ? (
                  <div>
                    <dt>
                      Discount
                      {preview.discountType === "PERCENTAGE" &&
                      preview.discountValue !== undefined &&
                      preview.discountValue !== null &&
                      String(preview.discountValue).trim() !== ""
                        ? " (" + displayValue(preview.discountValue) + "%)"
                        : ""}
                    </dt>
                    <dd>−{formatMoney(preview.discountAmount, preview.currency)}</dd>
                  </div>
                ) : null}
                {templateHasField("taxRate") && preview.taxAmount > 0 ? (
                  <div>
                    <dt>{taxLabel?.trim() || "Tax"}</dt>
                    <dd>{formatMoney(preview.taxAmount, preview.currency)}</dd>
                  </div>
                ) : null}
              {templateHasField("shippingAmount") && preview.shippingAmount > 0 ? (
                <div>
                  <dt>Shipping</dt>
                  <dd>{formatMoney(preview.shippingAmount, preview.currency)}</dd>
                </div>
              ) : null}
                <div className={styles.grandTotal}>
                  <dt>Total</dt>
                  <dd>{formatMoney(preview.totalAmount, preview.currency)}</dd>
                </div>
                {templateHasField("depositPaid") && preview.paidAmount > 0 ? (
                  <div>
                    <dt>Paid</dt>
                    <dd>−{formatMoney(preview.paidAmount, preview.currency)}</dd>
                  </div>
                ) : null}
                {templateHasField("depositPaid") && (preview.paidAmount > 0 || preview.remainingBalance !== preview.totalAmount) ? (
                  <div className={styles.balance}>
                    <dt>Remaining balance</dt>
                    <dd>{formatMoney(preview.remainingBalance, preview.currency)}</dd>
                  </div>
                ) : null}
              </dl>
            </div>

            <footer className={styles.documentFooter}>
              <span>{displayValue(preview.sender.name)}</span>
              <span>{displayValue(preview.invoiceNumber)}</span>
            </footer>
          </article>
        </div>
      </div>
    </section>
  );
}
