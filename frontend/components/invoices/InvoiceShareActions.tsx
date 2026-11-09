"use client";

import { useState } from "react";
import type { InvoiceCalculationResult } from "../../lib/invoice/calculations";
import type { Invoice } from "../../lib/invoice/types";
import {
  createEmailShareUrl,
  createInvoiceShareContent,
  shareInvoiceWithWebApi,
} from "./invoiceSharing";
import styles from "./InvoiceShareActions.module.css";

type ShareState = "idle" | "preparing" | "sharing" | "success" | "canceled" | "unsupported" | "error";

type InvoiceShareActionsProps = {
  invoice: Invoice;
  calculation: InvoiceCalculationResult;
  createPdfFile: () => Promise<File>;
  onDownloadPdf?: () => Promise<void>;
};

export default function InvoiceShareActions({
  invoice,
  calculation,
  createPdfFile,
  onDownloadPdf,
}: InvoiceShareActionsProps) {
  const [shareState, setShareState] = useState<ShareState>("idle");
  const [shareMessage, setShareMessage] = useState("");
  const shareContent = createInvoiceShareContent(invoice, calculation);
  const emailUrl = createEmailShareUrl(invoice, calculation);
  const isBusy = shareState === "preparing" || shareState === "sharing";

  async function handleWhatsAppShare() {
    if (isBusy) return;

    // Check if device supports sharing files directly (mobile / tablet)
    const canShareFiles =
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function";

    setShareState("preparing");
    setShareMessage("Preparing your invoice PDF for WhatsApp…");

    try {
      const file = await createPdfFile();
      let sharedDirectly = false;

      if (canShareFiles && navigator.canShare({ files: [file] })) {
        try {
          setShareState("sharing");
          setShareMessage("Opening WhatsApp with your invoice PDF attached…");
          await navigator.share({
            title: shareContent.subject,
            text: `Invoice ${invoice.invoiceNumber || "Draft"} for ${invoice.client.name}: ${shareContent.message.slice(0, 160)}...`,
            files: [file],
          });
          sharedDirectly = true;
          setShareState("success");
          setShareMessage("Invoice PDF sent to WhatsApp!");
          return;
        } catch (shareErr) {
          if (shareErr instanceof Error && shareErr.name === "AbortError") {
            setShareState("canceled");
            setShareMessage("Sharing canceled.");
            return;
          }
          // Fallback to desktop workflow if navigator.share fails
          sharedDirectly = false;
        }
      }

      if (!sharedDirectly) {
        // Desktop workflow:
        // 1. Download the actual PDF file directly
        if (onDownloadPdf) {
          await onDownloadPdf();
        } else {
          const url = URL.createObjectURL(file);
          const a = document.createElement("a");
          a.href = url;
          a.download = file.name;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }

        // 2. Open WhatsApp with pre-filled message asking client to check attached PDF
        const pdfMessage = encodeURIComponent(
          `Hello ${invoice.client.name},\n\nPlease find attached invoice *${invoice.invoiceNumber || "Draft"}* in PDF format.\n\nThank you!`
        );
        window.open(`https://wa.me/?text=${pdfMessage}`, "_blank");

        setShareState("success");
        setShareMessage(
          "Invoice PDF downloaded! Attach it directly in the opened WhatsApp chat."
        );
      }
    } catch (err) {
      setShareState("error");
      setShareMessage(
        err instanceof Error
          ? err.message
          : "Could not prepare WhatsApp PDF share. Please try again."
      );
    }
  }

  async function handleDeviceShare() {
    if (isBusy) return;
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
      setShareState("unsupported");
      setShareMessage("Device sharing is not available in this browser.");
      return;
    }

    setShareState("preparing");
    setShareMessage("Preparing the current invoice PDF…");
    try {
      const result = await shareInvoiceWithWebApi(
        navigator,
        shareContent.subject,
        shareContent.message,
        createPdfFile,
        () => {
          setShareState("sharing");
          setShareMessage("Opening your device share sheet…");
        },
      );
      if (result === "unsupported") {
        setShareState("unsupported");
        setShareMessage("Device sharing is not available in this browser.");
      } else if (result === "canceled") {
        setShareState("canceled");
        setShareMessage("Sharing was canceled. Nothing was sent.");
      } else {
        setShareState("success");
        setShareMessage(
          result === "shared-file"
            ? "The share sheet closed. Check your selected app to confirm sharing."
            : "This device cannot attach PDFs. Check your selected app to confirm the invoice details; no PDF was attached.",
        );
      }
    } catch (error) {
      setShareState("error");
      setShareMessage(
        error instanceof Error
          ? error.message
          : "Could not prepare sharing. Please try again.",
      );
    }
  }

  return (
    <section className={styles.shareSection} aria-labelledby="invoice-share-title">
      <div className={styles.shareHeading}>
        <div>
          <h3 id="invoice-share-title">Share invoice</h3>
          <p>These actions open a draft for you to review and send.</p>
        </div>
      </div>
      <div className={styles.shareButtons}>
        <button
          className={`${styles.shareButton} ${styles.whatsappButton}`}
          type="button"
          onClick={handleWhatsAppShare}
          disabled={isBusy}
          aria-busy={isBusy}
          aria-label="Share invoice PDF via WhatsApp"
        >
          <span aria-hidden="true">↗</span>
          WhatsApp (PDF)
        </button>
        <a
          className={`${styles.shareButton} ${styles.emailButton}`}
          href={emailUrl}
          aria-label="Open invoice email draft"
        >
          <span aria-hidden="true">✉</span>
          Email
        </a>
        <button
          className={`${styles.shareButton} ${styles.deviceButton}`}
          type="button"
          onClick={handleDeviceShare}
          disabled={isBusy}
          aria-busy={isBusy}
        >
          <span aria-hidden="true">↥</span>
          {shareState === "preparing"
            ? "Preparing PDF…"
            : shareState === "sharing"
              ? "Opening share…"
              : "Share PDF"}
        </button>
      </div>
      <p
        className={shareState === "error" ? styles.shareError : styles.shareStatus}
        role={shareState === "error" ? "alert" : "status"}
        aria-live="polite"
      >
        {shareMessage}
      </p>
    </section>
  );
}
