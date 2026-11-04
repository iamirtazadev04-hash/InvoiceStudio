"use client";

import { motion } from "motion/react";
import {
  revealItemVariants,
  staggerVariants,
} from "../../animations/variants/landing";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

const pillars = [
  {
    title: "60-Second Setup",
    description: (
      <>
        Create invoices faster with
        <br />
        dynamic fields and automatic
        <br />
        calculations.
      </>
    ),
    background: "pillar-setup.svg",
    icon: "pillar-setup-icon.svg",
    className: "pillar-setup",
  },
  {
    title: "WhatsApp Direct",
    description: (
      <>
        Send invoices straight to your clients
        <br />
        with instant one-click WhatsApp
        <br />
        forwarding.
      </>
    ),
    background: "pillar-whatsapp.svg",
    icon: "whatsapp-icon.svg",
    className: "pillar-whatsapp",
  },
  {
    title: "Vector PDF Tech",
    description: (
      <>
        Get crisp, print-ready PDFs with clean,
        <br />
        selectable typography. heer is teh
        <br />
        content of teh cards
      </>
    ),
    background: "pillar-pdf.svg",
    icon: "pillar-pdf-icon.svg",
    className: "pillar-pdf",
  },
];

export default function CorePillars() {
  const shouldReduceMotion = useReducedMotionPreference();

  return (
    <motion.section
      className="pillars-section"
      id="features"
      initial={shouldReduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.25 }}
      variants={revealItemVariants}
    >
      <h2 className="pillars-title">
        <span>CORE VALUE</span> PILLARS
      </h2>
      <motion.div className="pillars-list" variants={staggerVariants}>
        {pillars.map((pillar, index) => (
          <motion.article
            className={`pillar-card ${pillar.className}`}
            key={pillar.title}
            variants={revealItemVariants}
            whileHover={shouldReduceMotion ? undefined : { y: -5 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
          >
            <img
              className="pillar-shape"
              src={`/figma/${pillar.background}`}
              width="344"
              height={pillar.className === "pillar-setup" ? "229.544" : "229.184"}
              alt=""
            />
            <img
              className={`pillar-icon ${pillar.className}-icon`}
              src={`/figma/${pillar.icon}`}
              width={pillar.className === "pillar-pdf" ? "123" : "123"}
              height={
                pillar.className === "pillar-pdf"
                  ? "63"
                  : pillar.className === "pillar-setup"
                    ? "59.5379"
                    : "29.537"
              }
              alt=""
            />
            <span className="pillar-number">0{index + 1}</span>
            <div className="pillar-copy">
              <h3>{pillar.title}</h3>
              <p>{pillar.description}</p>
            </div>
          </motion.article>
        ))}
      </motion.div>
    </motion.section>
  );
}
