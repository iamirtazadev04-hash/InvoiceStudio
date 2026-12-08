"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

const HIGHLIGHTS = [
  {
    title: "Create, Manage, and Send Invoices with Ease.",
    description:
      "Bring client details, line items, and payment information together in one clear invoice.",
    label: "Simple invoice creation",
    initials: "01",
  },
  {
    title: "See Your Invoice Take Shape as You Type.",
    description:
      "Review a live preview and watch totals update as you add services, tax, and payment details.",
    label: "Live invoice preview",
    initials: "02",
  },
  {
    title: "Share a Polished Invoice in Moments.",
    description:
      "Download a print-ready PDF or prepare your invoice to share with your client.",
    label: "Ready to share",
    initials: "03",
  },
];

export default function AuthHighlight() {
  const reduceMotion = useReducedMotionPreference();
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setInterval(
      () => setActiveIndex((index) => (index + 1) % HIGHLIGHTS.length),
      4000,
    );
    return () => window.clearInterval(timer);
  }, [reduceMotion]);

  const highlight = HIGHLIGHTS[activeIndex];

  return (
    <section className="auth-highlight" aria-label="Invoice features" aria-live="polite">
      <div className="auth-highlight-viewport">
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={activeIndex}
            className="auth-highlight-slide"
            initial={reduceMotion ? false : { x: 36, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reduceMotion ? undefined : { x: -36, opacity: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2>{highlight.title}</h2>
            <p className="auth-highlight-description">{highlight.description}</p>
            <div className="auth-highlight-author">
              <span className="auth-highlight-avatar" aria-hidden="true">
                {highlight.initials}
              </span>
              <span className="auth-highlight-author-copy">
                <strong>Invoice XD</strong>
                <small>{highlight.label}</small>
              </span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="auth-highlight-dots" aria-hidden="true">
        {HIGHLIGHTS.map((item, index) => (
          <span key={item.initials} className={index === activeIndex ? "is-active" : ""} />
        ))}
      </div>
    </section>
  );
}
