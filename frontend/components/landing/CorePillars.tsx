"use client";

import { motion } from "motion/react";
import {
  revealItemVariants,
  staggerVariants,
} from "../../animations/variants/landing";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

type PillarIconType = "setup" | "whatsapp" | "pdf";

function PillarIcon({ type }: { type: PillarIconType }) {
  return (
    <svg
      className="pillar-icon"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {type === "setup" ? (
        <path d="M18.5 2.5 8 17h7l-1.5 12.5L24 14h-7l1.5-11.5Z" />
      ) : type === "whatsapp" ? (
        <>
          <path d="M26 15.2a10 10 0 0 1-14.8 8.7L5 26l2.1-6A10 10 0 1 1 26 15.2Z" />
          <path d="M12 11.5c.6 3.8 3 6.7 6.8 7.8l1.4-1.8-2.7-1.4-1.1 1.2a8.3 8.3 0 0 1-3.3-3.7l1-1.1-1.3-2.6-1.8 1.6Z" />
        </>
      ) : (
        <>
          <path d="M9 3.5h9l5 5v20H9z" />
          <path d="M18 3.5v5h5M12.5 15h7M12.5 19h7M12.5 23h5" />
        </>
      )}
    </svg>
  );
}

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
    icon: "setup" as const,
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
    icon: "whatsapp" as const,
    className: "pillar-whatsapp",
  },
  {
    title: "Vector PDF Tech",
    description: (
      <>
        Get crisp, print-ready PDFs with clean,
        <br />
        selectable typography.
      </>
    ),
    background: "pillar-pdf.svg",
    icon: "pdf" as const,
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
            <PillarIcon type={pillar.icon} />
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
