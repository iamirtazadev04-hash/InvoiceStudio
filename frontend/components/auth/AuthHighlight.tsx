"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

const SLIDES = [
  {
    title: "Create, Manage, and Send Invoices with Ease.",
    description:
      "Invoice generator makes billing feel effortless. Creating professional invoices and sharing them with clients has never been this simple.",
    author: "Imam Athaya",
    detail: "Head of Design, Mokanata Studio",
    initials: "IA",
  },
  {
    title: "See Your Invoice Take Shape as You Type.",
    description:
      "Review a live preview and watch totals update as you add services, tax, and payment details.",
    author: "Invoice XD",
    detail: "Live invoice preview",
    initials: "XD",
  },
  {
    title: "Share a Polished Invoice in Moments.",
    description:
      "Download a print-ready PDF or prepare your invoice to share with your client.",
    author: "Invoice XD",
    detail: "Ready to share",
    initials: "XD",
  },
];

export default function AuthHighlight() {
  const reduceMotion = useReducedMotionPreference();
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setInterval(
      () => setActiveIndex((index) => (index + 1) % SLIDES.length),
      4000,
    );
    return () => window.clearInterval(timer);
  }, [reduceMotion]);

  const slide = SLIDES[activeIndex];

  return (
    <section className="auth-highlight" aria-label="Customer testimonial and invoice features" aria-live="polite">
      <div className="auth-highlight-viewport">
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={activeIndex}
            className="auth-highlight-slide"
            initial={reduceMotion ? false : { x: "100%" }}
            animate={{ x: 0 }}
            exit={reduceMotion ? undefined : { x: "-100%" }}
            transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2>{slide.title}</h2>
            <p className="auth-highlight-description">{slide.description}</p>
            <div className="auth-highlight-author">
              <span className="auth-highlight-avatar" aria-hidden="true">{slide.initials}</span>
              <span className="auth-highlight-author-copy">
                <strong>{slide.author}</strong>
                <small>{slide.detail}</small>
              </span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
