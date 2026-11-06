"use client";

import { useState } from "react";
import type { InvoiceCalculationResult } from "../../lib/invoice/calculations";
import type { Invoice } from "../../lib/invoice/types";
import {
  createEmailShareUrl,
  createInvoiceShareContent,
  createWhatsAppShareUrl,
  shareInvoiceWithWebApi,
} from "./invoiceSharing";
import styles from "./InvoiceShareActions.module.css";

type ShareState = "idle" | "preparing" | "sharing" | "success" | "canceled" | "unsupported" | "error";

type InvoiceShareActionsProps = {
  invoice: Invoice;
  calculation: InvoiceCalculationResult;
  createPdfFile: () => Promise<File>;
};

export default function InvoiceShareActions({
  invoice,
  calculation,
  createPdfFile,
}: InvoiceShareActionsProps) {
  const [shareState, setShareState] = useState<ShareState>("idle");
  const [shareMessage, setShareMessage] = useState("");
  const shareContent = createInvoiceShareContent(invoice, calculation);
  const whatsappUrl = createWhatsAppShareUrl(invoice, calculation);
  const emailUrl = createEmailShareUrl(invoice, calculation);
  const isBusy = shareState === "preparing" || shareState === "sharing";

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
        <a
          className={`${styles.shareButton} ${styles.whatsappButton}`}
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open invoice message in WhatsApp"
        >
          <span aria-hidden="true">↗</span>
          WhatsApp
        </a>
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
