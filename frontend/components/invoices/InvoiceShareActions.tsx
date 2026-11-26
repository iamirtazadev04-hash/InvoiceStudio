"use client";

import { useEffect, useState } from "react";
import type { InvoiceCalculationResult } from "../../lib/invoice/calculations";
import type { Invoice } from "../../lib/invoice/types";
import {
  createEmailShareUrl,
  createInvoiceShareContent,
  shareInvoiceWithWebApi,
} from "./invoiceSharing";
import styles from "./InvoiceShareActions.module.css";

type ShareState =
  | "idle"
  | "preparing"
  | "sharing"
  | "opened"
  | "handedOff"
  | "canceled"
  | "unsupported"
  | "error";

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

  useEffect(() => {
    if (shareState === "idle" || isBusy) return;
    const timeout = window.setTimeout(() => {
      setShareState("idle");
      setShareMessage("");
    }, 5000);
    return () => window.clearTimeout(timeout);
  }, [isBusy, shareState]);

  function resetShareStatus() {
    setShareState("idle");
    setShareMessage("");
  }

  async function handleWhatsAppShare() {
    if (isBusy) return;
    resetShareStatus();

    const canShareFiles =
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function";

    setShareState("preparing");
    setShareMessage("Preparing your invoice PDF for WhatsApp…");

    try {
      const file = await createPdfFile();
      let handedOff = false;

      if (canShareFiles && navigator.canShare({ files: [file] })) {
        try {
          setShareState("sharing");
          setShareMessage("Handing off to WhatsApp…");
          await navigator.share({
            title: shareContent.subject,
            text: `Invoice ${invoice.invoiceNumber || "Draft"} for ${invoice.client.name}: ${shareContent.message.slice(0, 160)}...`,
            files: [file],
          });
          handedOff = true;
          setShareState("handedOff");
          setShareMessage("Share sheet opened. Confirm sending in WhatsApp to deliver the PDF.");
          return;
        } catch (shareErr) {
          if (shareErr instanceof Error && shareErr.name === "AbortError") {
            setShareState("canceled");
            setShareMessage("WhatsApp handoff canceled.");
            return;
          }
          handedOff = false;
        }
      }

      if (!handedOff) {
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

        const pdfMessage = encodeURIComponent(
          `Hello ${invoice.client.name},\n\nPlease find attached invoice *${invoice.invoiceNumber || "Draft"}* in PDF format.\n\nThank you!`
        );
        window.open(`https://wa.me/?text=${pdfMessage}`, "_blank");

        setShareState("opened");
        setShareMessage("WhatsApp opened with a message draft. Attach the downloaded PDF and confirm sending in WhatsApp.");
      }
    } catch (err) {
      setShareState("error");
      setShareMessage(
        err instanceof Error
          ? err.message
          : "Could not open WhatsApp with your invoice PDF. Please try again."
      );
    }
  }

  async function handleEmailShareWithPdf() {
    if (isBusy) return;
    resetShareStatus();

    setShareState("preparing");
    setShareMessage("Preparing your invoice PDF for email…");

    try {
      const file = await createPdfFile();

      const canShareFiles =
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] });

      if (canShareFiles) {
        try {
          setShareState("sharing");
          setShareMessage("Handing off to your email app…");
          await navigator.share({
            title: shareContent.subject,
            text: shareContent.message,
            files: [file],
          });
          setShareState("handedOff");
          setShareMessage("Share sheet opened. Confirm sending in your email app to deliver the PDF.");
          return;
        } catch (shareErr) {
          if (shareErr instanceof Error && shareErr.name === "AbortError") {
            setShareState("canceled");
            setShareMessage("Email handoff canceled.");
            return;
          }
        }
      }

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

      setShareState("opened");
      setShareMessage("Email draft opened. Attach the downloaded PDF and confirm sending in your email app.");
    } catch (err) {
      setShareState("error");
      setShareMessage(
        err instanceof Error
          ? err.message
          : "Could not open your email app with the invoice PDF. Please try again."
      );
    }
  }

  async function handleDeviceShare() {
    if (isBusy) return;
    resetShareStatus();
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
          setShareMessage("Opening share options…");
        },
      );
      if (result === "unsupported") {
        setShareState("unsupported");
        setShareMessage("Device sharing is not available in this browser.");
      } else if (result === "canceled") {
        setShareState("canceled");
        setShareMessage("Sharing canceled.");
      } else {
        setShareState("handedOff");
        setShareMessage("Share sheet opened. Confirm sending in your selected app to deliver the PDF.");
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
          <p>Open your invoice PDF in WhatsApp, Email, or other sharing apps.</p>
        </div>
      </div>
      <div className={styles.shareButtons}>
        <button
          className={`${styles.shareButton} ${styles.whatsappButton}`}
          type="button"
          onClick={handleWhatsAppShare}
          disabled={isBusy}
          aria-busy={isBusy}
          aria-label="Open WhatsApp with invoice PDF"
          title="Open WhatsApp with invoice PDF"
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
          aria-label="Open email app with invoice PDF"
          title="Open email app with invoice PDF"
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
          aria-label="Open more PDF sharing options"
          title="Open more apps to share the PDF"
        >
          <span aria-hidden="true">↥</span>
          More Options (PDF)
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
