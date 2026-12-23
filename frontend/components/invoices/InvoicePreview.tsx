"use client";

import { useEffect, useRef, useState } from "react";
import type { InvoiceCalculationResult } from "../../lib/invoice/calculations";
import type { Invoice } from "../../lib/invoice/types";
import { formatCurrencyAmount } from "../../lib/format/currency";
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
import { GalleryInvoicePages, type GalleryInvoiceData } from "../templates/GalleryInvoicePreview";
import { applyGalleryFont, DEFAULT_GALLERY_TEMPLATE_ID, resolveGalleryTemplate } from "../../lib/invoice/galleryTemplates";
import styles from "./InvoicePreview.module.css";

type InvoicePreviewProps = {
  invoice: Invoice;
  calculation: InvoiceCalculationResult;
  autoDownload?: boolean;
  /** Replaces the page with the generated PDF, for links sent to clients. */
  autoOpenPdf?: boolean;
  /** Called when the PDF from autoOpenPdf could not be made. */
  onAutoOpenPdfError?: () => void;
  onExportStateChange?: (isExporting: boolean) => void;
  showShareActions?: boolean;
  compact?: boolean;
  fitToViewport?: boolean;
  livePreviewOnly?: boolean;
  hideToolbar?: boolean;
  onExpand?: () => void;
  sectionClassName?: string;
  viewportClassName?: string;
  /** Compact preview only: scale by width alone so the sheet is exactly as wide as its container and as tall as it then needs to be, so nothing is cropped. */
  fitWidth?: boolean;
  /** Dark text for a light (cream) surface, instead of the default light-on-dark. */
  light?: boolean;
  taxLabel?: string;
  workspaceInitials?: string;
  onSendEmail?: () => Promise<{ sentTo: string; publicUrl: string; status: string }>;
  onGetPublicLink?: () => Promise<{ publicUrl: string }>;
  /** Where the PDF Pay Now button sends the client; leave out for invoices that cannot be paid online. */
  getPayUrl?: () => Promise<string | undefined>;
  bankDetails?: Record<string, string> | null;
  previewModel?: InvoicePreviewModel;
};

type PrintState = "idle" | "preparing" | "dialog" | "error";
type PdfExportState = "idle" | "preparing" | "exporting" | "success" | "error";

const PRINT_BODY_CLASS = "invoice-print-active";
const PRINT_PREP_TIMEOUT_MS = 600;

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

function galleryDate(value: string): string {
  if (!value) return "—";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dateOnly ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function toGalleryData(
  preview: InvoicePreviewModel,
  taxLabel: string | undefined,
  workspaceInitials: string | undefined,
): GalleryInvoiceData {
  const money = (value: number) => formatCurrencyAmount(value, preview.currency);
  const senderName = preview.sender.name?.trim() || "Your business";
  const totals: GalleryInvoiceData["totals"] = [{ label: "Subtotal", value: money(preview.subtotal) }];
  if (preview.discountAmount > 0) totals.push({ label: "Discount", value: `-${money(preview.discountAmount)}` });
  if (preview.taxAmount > 0 || preview.taxRate > 0) {
    const rate = Math.round(preview.taxRate * 10000) / 100;
    totals.push({ label: `${taxLabel || "Tax"} (${rate}%)`, value: money(preview.taxAmount) });
  }
  if (preview.shippingAmount > 0) totals.push({ label: "Shipping", value: money(preview.shippingAmount) });
  if (preview.paidAmount > 0) totals.push({ label: "Paid", value: `-${money(preview.paidAmount)}` });
  return {
    senderName,
    senderLine: preview.sender.tagline?.trim() || preview.sender.email || "",
    senderAddress: preview.sender.address ?? "",
    logoInitial: (workspaceInitials || senderName).trim().charAt(0).toUpperCase() || "I",
    logoUrl: preview.sender.logoUrl,
    invoiceNumber: preview.invoiceNumber || "Draft",
    issued: galleryDate(preview.issuedAt),
    due: galleryDate(preview.dueAt),
    clientName: preview.client.company?.trim() || preview.client.name?.trim() || "No client selected",
    clientAddress: [
      preview.client.company?.trim() ? preview.client.name : "",
      preview.client.email,
      preview.client.address,
    ].filter((line) => line && line.trim()).join("\n"),
    items: preview.items.length > 0
      ? preview.items.map((item) => ({
          id: item.id,
          description: item.description || "Item name required",
          detail: item.subDescription || undefined,
          quantity: String(item.quantity ?? 0),
          rate: money(Number(item.unitPrice ?? 0)),
          amount: money(item.amount),
        }))
      : [{ id: "empty", description: "Add an item", quantity: "—", rate: "—", amount: "—" }],
    totals,
    totalDue: money(preview.remainingBalance),
    terms: [preview.paymentTerms, preview.paymentMethod].filter(Boolean).join(" · "),
    notes: preview.notes,
  };
}

function createPrintName(invoiceNumber: string): string {
  const safeNumber = invoiceNumber.trim().replace(/[^\w.-]+/g, "-");
  return "Invoice-" + (safeNumber || "Draft");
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
  autoOpenPdf,
  onAutoOpenPdfError,
  onExportStateChange,
  showShareActions = true,
  compact = false,
  fitToViewport = false,
  livePreviewOnly = false,
  hideToolbar = false,
  onExpand,
  sectionClassName,
  viewportClassName,
  fitWidth = false,
  light = false,
  taxLabel,
  workspaceInitials,
  onSendEmail,
  onGetPublicLink,
  getPayUrl,
  bankDetails,
  previewModel,
}: InvoicePreviewProps) {
  const previewRef = useRef<HTMLElement | null>(null);
  const compactViewportRef = useRef<HTMLDivElement | null>(null);
  const [compactScale, setCompactScale] = useState(0.45);
  const [compactHeight, setCompactHeight] = useState<number | undefined>(undefined);
  const previousTitle = useRef<string | null>(null);
  const exportLock = useRef(false);
  const [isPdfActionBusy, setIsPdfActionBusy] = useState(false);
  const [printState, setPrintState] = useState<PrintState>("idle");
  const [pdfExportState, setPdfExportState] = useState<PdfExportState>("idle");
  const [pdfExportError, setPdfExportError] = useState("");
  const [pdfExportStyle, setPdfExportStyle] = useState(false);

  const preview = previewModel ?? createInvoicePreviewModel(invoice, calculation);
  const galleryTemplate = applyGalleryFont(
    resolveGalleryTemplate(invoice.theme?.template) ??
      resolveGalleryTemplate(DEFAULT_GALLERY_TEMPLATE_ID)!,
    invoice.theme?.fontPreset,
  );

  useEffect(() => {
    if (!compact || !compactViewportRef.current) return;
    const viewport = compactViewportRef.current;
    const updateScale = () => {
      const paper = previewRef.current;
      if (!paper) return;
      const pageWidth = paper.offsetWidth || 794;
      const pageHeight = Math.max(paper.scrollHeight, paper.offsetHeight) || 1123;
      if (fitWidth) {
        const scale = Math.min(1, viewport.clientWidth / pageWidth);
        setCompactScale(scale);
        setCompactHeight(Math.ceil(pageHeight * scale));
        return;
      }
      setCompactScale(Math.min(
        1,
        viewport.clientWidth / pageWidth,
        viewport.clientHeight / pageHeight,
      ));
    };
    const observer = new ResizeObserver(updateScale);
    observer.observe(viewport);
    if (previewRef.current) observer.observe(previewRef.current);
    updateScale();
    return () => observer.disconnect();
  }, [compact, fitWidth, galleryTemplate.layout]);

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
    if ((!autoDownload && !autoOpenPdf) || autoDownloadTriggered.current) return;
    // Small delay to let the preview render fully
    const timer = setTimeout(() => {
      autoDownloadTriggered.current = true;
      if (autoOpenPdf) handleOpenPdf();
      else handleDownloadPdf();
    }, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoDownload, autoOpenPdf]);

  async function withPreparedPdf<T>(
    action: (element: HTMLElement) => Promise<T>,
  ): Promise<T> {
    if (exportLock.current) throw new Error("Another PDF action is already in progress.");
    if (!previewRef.current) throw new Error("The invoice preview is not ready.");

    exportLock.current = true;
    setIsPdfActionBusy(true);
    onExportStateChange?.(true);
    setPdfExportStyle(true);
    let multipageTarget: HTMLElement | null = null;
    let previousMinHeight = "";
    let previousMinHeightPriority = "";
    let previousMultipageAttribute: string | null = null;

    try {
      await nextPaint();

      const target = previewRef.current;
      if (!target) throw new Error("The invoice preview is not ready.");

      await ensureInvoiceFonts(target);
      await nextPaint();

      const images = Array.from(target.querySelectorAll("img"));
      await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
      await nextPaint();

      const pageHeight = 1123;
      const pageCount = Math.max(1, Math.ceil(target.scrollHeight / pageHeight));
      if (pageCount > 1) {
        multipageTarget = target;
        previousMinHeight = target.style.getPropertyValue("min-height");
        previousMinHeightPriority = target.style.getPropertyPriority("min-height");
        previousMultipageAttribute = target.getAttribute("data-pdf-multipage");
        target.setAttribute("data-pdf-multipage", "true");
        target.style.setProperty("min-height", `${pageCount * pageHeight}px`, "important");
        await nextPaint();
      }

      return await action(target);
    } finally {
      if (multipageTarget) {
        if (previousMinHeight) {
          multipageTarget.style.setProperty("min-height", previousMinHeight, previousMinHeightPriority);
        } else {
          multipageTarget.style.removeProperty("min-height");
        }
        if (previousMultipageAttribute === null) {
          multipageTarget.removeAttribute("data-pdf-multipage");
        } else {
          multipageTarget.setAttribute("data-pdf-multipage", previousMultipageAttribute);
        }
      }
      setPdfExportStyle(false);
      setIsPdfActionBusy(false);
      onExportStateChange?.(false);
      exportLock.current = false;
    }
  }

  async function resolvePayUrl(): Promise<string | undefined> {
    try {
      return await getPayUrl?.();
    } catch {
      return undefined;
    }
  }

  async function handleOpenPdf() {
    try {
      const payUrl = await resolvePayUrl();
      const blob = await withPreparedPdf((target) =>
        createInvoicePdfBlob(target, invoicePdfFilename(invoice.invoiceNumber), { payUrl }),
      );
      window.location.replace(URL.createObjectURL(blob));
    } catch (error) {
      console.error("Could not open the invoice PDF.", error);
      onAutoOpenPdfError?.();
    }
  }

  async function handleDownloadPdf() {
    if (isPdfActionBusy) return;
    setPdfExportError("");
    setPdfExportState("preparing");
    try {
      const payUrl = await resolvePayUrl();
      await withPreparedPdf(async (target) => {
        setPdfExportState("exporting");
        await downloadInvoiceElement(
          target,
          invoicePdfFilename(invoice.invoiceNumber),
          { payUrl },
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
    const payUrl = await resolvePayUrl();
    return withPreparedPdf(async (target) => {
      const blob = await createInvoicePdfBlob(target, filename, { payUrl });
      return new File([blob], filename, { type: "application/pdf" });
    });
  }

  async function handlePrint() {
    if (printState === "preparing" || !previewRef.current) return;

    const target = previewRef.current;
    setPrintState("preparing");

    const preparation = (async () => {
      await ensureInvoiceFonts(target).catch(() => undefined);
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
      className={`${styles.previewSection}${compact ? ` ${styles.compactPreviewSection}` : ""}${light ? ` ${styles.lightTone}` : ""}${sectionClassName ? ` ${sectionClassName}` : ""}`}
      aria-label="Invoice preview"
    >
      {!hideToolbar ? (
        <>
          <div className={styles.previewToolbar}>
            <div>
              <p className={styles.eyebrow}>DOCUMENT PREVIEW</p>
              <h2 id="invoice-preview-title">A4 invoice</h2>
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
            Download the rendered invoice directly, or use Print to open your browser's print dialog.
          </p>
        </>
      ) : null}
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
          ? "Preparing the invoice…"
          : pdfExportState === "exporting"
            ? "Generating and downloading the PDF…"
            : pdfExportState === "success"
              ? "PDF downloaded as " + invoicePdfFilename(invoice.invoiceNumber)
              : pdfExportState === "error"
                ? pdfExportError || "PDF download failed. Please try again."
                : ""}
      </p>
      <div
        className={`${styles.previewViewport}${viewportClassName ? ` ${viewportClassName}` : ""}`}
        ref={compact ? compactViewportRef : undefined}
        style={compact && fitWidth && compactHeight ? { height: compactHeight, minHeight: 0, flex: "none" } : undefined}
      >
        <div>
          <article
              ref={previewRef}
              className={`${styles.paper} ${styles.galleryPaper}${compact ? ` ${styles.compactPaper}` : ""}`}
              style={compact ? { transform: `scale(${compactScale})` } : undefined}
              aria-label={"Invoice " + (preview.invoiceNumber || "Draft")}
            >
              <GalleryInvoicePages
                pdfMode={pdfExportStyle}
                layout={galleryTemplate.layout}
                primaryColor={galleryTemplate.primary}
                secondaryColor={galleryTemplate.secondary}
                fontFamily={galleryTemplate.font}
                bodyFontFamily={galleryTemplate.bodyFont}
                appearance={invoice.appearance}
                data={toGalleryData(preview, taxLabel, workspaceInitials)}
              />
            </article>
        </div>
      </div>
    </section>
  );
}
