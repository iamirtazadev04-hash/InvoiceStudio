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

  async function handleEmailShareWithPdf() {
    if (isBusy) return;

    setShareState("preparing");
    setShareMessage("Preparing your invoice PDF for Email…");

    try {
      const file = await createPdfFile();

      // Check if device supports sharing files directly to email app
      const canShareFiles =
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] });

      if (canShareFiles) {
        try {
          setShareState("sharing");
          setShareMessage("Opening email app with invoice PDF attached…");
          await navigator.share({
            title: shareContent.subject,
            text: shareContent.message,
            files: [file],
          });
          setShareState("success");
          setShareMessage("Invoice PDF shared to email!");
          return;
        } catch (shareErr) {
          if (shareErr instanceof Error && shareErr.name === "AbortError") {
            setShareState("canceled");
            setShareMessage("Email sharing canceled.");
            return;
          }
        }
      }

      // Desktop fallback: Download PDF and open mail client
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

      window.location.href = emailUrl;

      setShareState("success");
      setShareMessage(
        "Invoice PDF downloaded! Attach it to your opened email draft."
      );
    } catch (err) {
      setShareState("error");
      setShareMessage(
        err instanceof Error
          ? err.message
          : "Could not prepare Email PDF share. Please try again."
      );
    }
  }

  async function handleDeviceShare() {
    if (isBusy) return;
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
      setShareState("unsupported");
      setShareMessage("Device sharing options are not available in this browser.");
      return;
    }

    setShareState("preparing");
    setShareMessage("Preparing your invoice PDF for sharing…");
    try {
      const result = await shareInvoiceWithWebApi(
        navigator,
        shareContent.subject,
        shareContent.message,
        createPdfFile,
        () => {
          setShareState("sharing");
          setShareMessage("Opening share options (choose WhatsApp, Email, Drive, etc.)…");
        },
      );
      if (result === "unsupported") {
        setShareState("unsupported");
        setShareMessage("Device sharing is not available in this browser.");
      } else if (result === "canceled") {
        setShareState("canceled");
        setShareMessage("Sharing canceled.");
      } else {
        setShareState("success");
        setShareMessage(
          result === "shared-file"
            ? "Invoice PDF sent via your selected app!"
            : "Invoice shared successfully.",
        );
      }
    } catch (error) {
      setShareState("error");
      setShareMessage(
        error instanceof Error
          ? error.message
          : "Could not open sharing options. Please try again.",
      );
    }
  }

  return (
    <section className={styles.shareSection} aria-labelledby="invoice-share-title">
      <div className={styles.shareHeading}>
        <div>
          <h3 id="invoice-share-title">Share invoice</h3>
          <p>Send your invoice as PDF via WhatsApp, Email, or more apps.</p>
        </div>
      </div>
      <div className={styles.shareButtons}>
        <button
          className={`${styles.shareButton} ${styles.whatsappButton}`}
          type="button"
          onClick={handleWhatsAppShare}
          disabled={isBusy}
          aria-busy={isBusy}
          aria-label="Send invoice as PDF to WhatsApp"
          title="Send invoice PDF to WhatsApp"
        >
          <span aria-hidden="true">↗</span>
          WhatsApp (PDF)
        </button>
        <button
          className={`${styles.shareButton} ${styles.emailButton}`}
          type="button"
          onClick={handleEmailShareWithPdf}
          disabled={isBusy}
          aria-busy={isBusy}
          aria-label="Send invoice as PDF via Email"
          title="Send invoice PDF via Email"
        >
          <span aria-hidden="true">✉</span>
          Email (PDF)
        </button>
        <button
          className={`${styles.shareButton} ${styles.deviceButton}`}
          type="button"
          onClick={handleDeviceShare}
          disabled={isBusy}
          aria-busy={isBusy}
          aria-label="More PDF sharing options"
          title="Show multiple apps to send PDF"
        >
          <span aria-hidden="true">↥</span>
          {shareState === "preparing"
            ? "Preparing PDF…"
            : shareState === "sharing"
              ? "Opening options…"
              : "More Options (PDF)"}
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
