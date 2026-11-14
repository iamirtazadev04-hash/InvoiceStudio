"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { revealVariants } from "../../animations/variants/landing";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

const channels = [
  { id: "email", label: "Email dispatch", title: "DELIVERY / EMAIL" },
  { id: "whatsapp", label: "WhatsApp forwarding", title: "DELIVERY / WHATSAPP" },
  { id: "link", label: "Web link", title: "DELIVERY / WEB LINK" },
] as const;

function InvoiceEmailPreview({
  channel,
  reduceMotion,
}: {
  channel: string;
  reduceMotion: boolean;
}) {
  const message =
    channel === "whatsapp"
      ? "Invoice ready to share on WhatsApp"
      : channel === "link"
        ? "Secure invoice link ready to share"
        : "Invoice attached and ready for dispatch";

  return (
    <div className="delivery-preview">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          className="delivery-preview-content"
          key={channel}
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: 0.17, ease: "easeOut" }}
        >
          <div className="preview-toolbar">
            <span>{channels.find((item) => item.id === channel)?.title}</span>
            <span>INVOICE STUDIO</span>
          </div>
          <div className="email-window">
            <div className="email-window-head">
              <span>New message</span>
              <span>•••</span>
            </div>
            <div className="email-to">
              <span>To</span>
              <strong>account@acmecorp.com</strong>
            </div>
            <div className="attachment-card">
              <span className="pdf-icon">PDF</span>
              <span>
                <strong>INV-2026-0084.pdf</strong>
                <small>A4 document · Ready to attach</small>
              </span>
            </div>
            <div className="delivery-status">
              <span />
              <p>{message}</p>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default function OneInvoice() {
  const [activeChannel, setActiveChannel] = useState("email");
  const reduceMotion = useReducedMotionPreference();

  return (
    <motion.section
      className="one-invoice-section"
      id="why-us"
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.25 }}
      variants={revealVariants}
    >
      <div className="delivery-copy">
        <h2>
          One Invoice.
          <br />
          <span>Your way to deliver</span>
        </h2>
        <p>
          Choose the channel that makes sense for the client. Keep the handoff
          simple and the document consistent.
        </p>
        <div className="delivery-options" aria-label="Invoice delivery channel">
          {channels.map((channel) => (
            <button
              key={channel.id}
              type="button"
              className={`delivery-option${
                activeChannel === channel.id ? " is-active" : ""
              }`}
              aria-pressed={activeChannel === channel.id}
              onClick={() => setActiveChannel(channel.id)}
            >
              <span className="delivery-option-label">{channel.label}</span>
              {activeChannel === channel.id && (
                <span className="delivery-option-arrow" aria-hidden="true">
                  ↗
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      <InvoiceEmailPreview channel={activeChannel} reduceMotion={reduceMotion} />
    </motion.section>
  );
}
