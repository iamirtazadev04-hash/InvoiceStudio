"use client";

import { motion } from "motion/react";
import {
  revealItemVariants,
  revealVariants,
  staggerVariants,
} from "../../animations/variants/landing";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

const features = [
  {
    title: "WhatsApp drafts",
    description: "Create a message with the current invoice summary. Review it in WhatsApp and choose when to send.",
    icon: "M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.1-4.6a8.5 8.5 0 1 1 16.4-3.9ZM8.5 8.5c.5 3 2 4.5 5 6l1.2-1.2 2 1c-.2 1.1-.9 1.8-2 2-3.9-.3-7.7-4.1-8-8 .2-1.1.9-1.8 2-2l1 2-1.2 1.2Z",
    className: "feature-whatsapp",
  },
  {
    title: "Email drafts",
    description: "Open a prefilled email with the invoice details. You review the message and send it from your own email app.",
    icon: "M3 6h18v12H3zM3 7l9 7 9-7",
    className: "feature-email",
  },
  {
    title: "Real-time calculations",
    description: "Line totals, discount, tax, shipping, paid amount, and balance recalculate as invoice fields change.",
    icon: "M5 4h14v16H5zM8 8h8m-8 4h2m2 0h2m2 0h.01M8 16h2m2 0h2m2 0h.01",
    className: "feature-calculation",
  },
  {
    title: "Create without login",
    description: "Start a local draft without an account. Invoice details stay in the current tab and are not saved automatically.",
    icon: "M12 3 4.5 6v5.5c0 4.5 3.2 7.8 7.5 9.5 4.3-1.7 7.5-5 7.5-9.5V6L12 3Zm-3.5 9 2.2 2.2 4.8-4.8",
    className: "feature-local",
  },
];

export default function CorePillars() {
  const reduceMotion = useReducedMotionPreference();

  return (
    <motion.section
      className="pillars-section"
      id="features"
      aria-labelledby="features-title"
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={revealVariants}
    >
      <header className="section-heading">
        <p className="section-eyebrow">MADE FOR EVERYDAY BILLING</p>
        <h2 id="features-title">Everything you need to send an invoice.</h2>
        <p>Useful tools with a clear handoff: your invoice stays yours, and you choose what happens next.</p>
      </header>
      <motion.div className="pillars-list" variants={staggerVariants}>
        {features.map((feature, index) => (
          <motion.article
            className={`pillar-card ${feature.className}`}
            key={feature.title}
            variants={revealItemVariants}
            whileHover={reduceMotion ? undefined : { y: -4 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
          >
            <span className="feature-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d={feature.icon} /></svg>
            </span>
            <span className="pillar-number">0{index + 1}</span>
            <div className="pillar-copy">
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </div>
            <span className="feature-card-glow" aria-hidden="true" />
          </motion.article>
        ))}
      </motion.div>
    </motion.section>
  );
}
