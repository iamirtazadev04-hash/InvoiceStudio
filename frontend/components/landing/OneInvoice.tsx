"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { revealVariants } from "../../animations/variants/landing";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

const channels = [
  { id: "email", label: "Email dispatch", title: "DELIVERY / EMAIL" },
  { id: "whatsapp", label: "WhatsApp forwarding", title: "DELIVERY / WHATSAPP" },
  { id: "link", label: "Web link", title: "DELIVERY / WEB LINK" },
] as const;

type ChannelId = (typeof channels)[number]["id"];

// The panel slides in from the side the new channel sits on, and the old one leaves the other way.
const panelVariants: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 36, scale: 0.97 }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir * -28,
    scale: 0.98,
    transition: { duration: 0.18, ease: "easeIn" },
  }),
};

// Inside the panel, each piece rises into place one after another.
const stackVariants: Variants = {
  enter: {},
  center: { transition: { delayChildren: 0.12, staggerChildren: 0.09 } },
};

const itemVariants: Variants = {
  enter: { opacity: 0, y: 12 },
  center: { opacity: 1, y: 0, transition: { duration: 0.32, ease: "easeOut" } },
};

const bubbleVariants: Variants = {
  enter: { opacity: 0, y: 14, scale: 0.92 },
  center: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: "spring", stiffness: 320, damping: 24 },
  },
};

function EmailWindow() {
  return (
    <motion.div className="email-window" variants={stackVariants}>
      <motion.div className="email-window-head" variants={itemVariants}>
        <span>New message</span>
        <span>•••</span>
      </motion.div>
      <motion.div className="email-to" variants={itemVariants}>
        <span>To</span>
        <strong>Client email</strong>
      </motion.div>
      <motion.div className="attachment-card" variants={itemVariants}>
        <span className="pdf-icon">PDF</span>
        <span>
          <strong>invoice.pdf</strong>
          <small>A4 document · Ready to attach</small>
        </span>
      </motion.div>
      <motion.div className="delivery-status" variants={itemVariants}>
        <span />
        <p>Invoice attached and ready for dispatch</p>
      </motion.div>
    </motion.div>
  );
}

function WhatsAppWindow() {
  return (
    <motion.div className="channel-window is-whatsapp" variants={stackVariants}>
      <motion.div className="wa-head" variants={itemVariants}>
        <span className="wa-avatar">JS</span>
        <span>
          <strong>Jackson Studio</strong>
          <small>Business account</small>
        </span>
      </motion.div>
      <motion.div className="wa-bubble" variants={bubbleVariants}>
        <div className="wa-file">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 3h8l4 4v14H6z" />
            <path d="M9 12h6M9 16h6M9 8h3" />
          </svg>
          <strong>INV#16.pdf</strong>
          <small>PDF · 148 KB</small>
        </div>
        <p className="wa-text">
          Hi Olivia, your invoice <b>INV#16</b> for <b>$860.00</b> is ready.
          Due Nov 14, 2026.
        </p>
        <div className="wa-view">View invoice</div>
        <div className="wa-time">
          10:42
          <svg className="wa-ticks" viewBox="0 0 18 11" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-label="Read">
            <path d="M1 5.8l3.1 3.1L10.2 1.8" />
            <path d="M7.2 8.2l.7.7L14.3 1.8" />
          </svg>
        </div>
      </motion.div>
    </motion.div>
  );
}

function LinkWindow() {
  const [copied, setCopied] = useState(false);

  // The link is typed out, then "Copy" is pressed.
  useEffect(() => {
    const id = window.setTimeout(() => setCopied(true), 2100);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <motion.div className="channel-window is-link" variants={stackVariants}>
      <motion.div className="lk-head" variants={itemVariants}>
        <span>Share invoice link</span>
        <span>•••</span>
      </motion.div>
      <motion.div className="lk-label" variants={itemVariants}>
        Public link
      </motion.div>
      <motion.div className="lk-field" variants={itemVariants}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
          <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
        </svg>
        <span className="lk-url">invoicexd.com/i/inv-042-8f3k</span>
        <span className={`lk-copy${copied ? " is-copied" : ""}`}>
          {copied ? "✓ Copied" : "Copy"}
        </span>
      </motion.div>
      <motion.div className="lk-chips" variants={itemVariants}>
        <span>No login needed</span>
        <span>Always up to date</span>
        <span>PDF download</span>
      </motion.div>
      <motion.div className="lk-status" variants={itemVariants}>
        <span />
        <p>{copied ? "Link copied and ready to share" : "Secure invoice link ready to share"}</p>
      </motion.div>
    </motion.div>
  );
}

function DeliveryPreview({
  channel,
  direction,
  reduceMotion,
}: {
  channel: ChannelId;
  direction: number;
  reduceMotion: boolean;
}) {
  return (
    <div className="delivery-preview">
      <AnimatePresence mode="wait" initial={false} custom={direction}>
        <motion.div
          className="delivery-preview-content"
          key={channel}
          custom={direction}
          variants={reduceMotion ? undefined : panelVariants}
          initial={reduceMotion ? false : "enter"}
          animate="center"
          exit={reduceMotion ? undefined : "exit"}
        >
          <motion.div
            className="delivery-preview-stack"
            variants={reduceMotion ? undefined : stackVariants}
            initial={reduceMotion ? false : "enter"}
            animate="center"
          >
            <motion.div className="preview-toolbar" variants={reduceMotion ? undefined : itemVariants}>
              <span>{channels.find((item) => item.id === channel)?.title}</span>
              <span>Invoice XD</span>
            </motion.div>
            {channel === "whatsapp" ? (
              <WhatsAppWindow />
            ) : channel === "link" ? (
              <LinkWindow />
            ) : (
              <EmailWindow />
            )}
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default function OneInvoice() {
  const [activeChannel, setActiveChannel] = useState<ChannelId>("email");
  const [direction, setDirection] = useState(1);
  const previous = useRef(0);
  const reduceMotion = useReducedMotionPreference();

  const choose = (id: ChannelId) => {
    const next = channels.findIndex((channel) => channel.id === id);
    setDirection(next >= previous.current ? 1 : -1);
    previous.current = next;
    setActiveChannel(id);
  };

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
              onClick={() => choose(channel.id)}
            >
              <svg
                className="delivery-option-arrow"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M2.5 8h10m-4-4 4 4-4 4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="delivery-option-label">{channel.label}</span>
            </button>
          ))}
        </div>
      </div>
      <DeliveryPreview
        channel={activeChannel}
        direction={direction}
        reduceMotion={reduceMotion}
      />
    </motion.section>
  );
}
