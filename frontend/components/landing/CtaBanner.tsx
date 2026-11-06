"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { revealVariants } from "../../animations/variants/landing";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

export default function CtaBanner() {
  const reduceMotion = useReducedMotionPreference();

  return (
    <motion.section
      className="cta-section"
      id="create"
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.5 }}
      variants={revealVariants}
    >
      <div className="cta-copy">
        <h2>Ready to create your next invoice?</h2>
        <p>
          Start a local draft, check every detail, then download or open a draft to share.
        </p>
      </div>
      <motion.div
        className="button-gold cta-button"
        whileHover={reduceMotion ? undefined : { scale: 1.025 }}
        whileTap={reduceMotion ? undefined : { scale: 0.98 }}
      >
        <Link href="/create">
          <span>Create Invoice Free</span>
          <span aria-hidden="true">↗</span>
        </Link>
      </motion.div>
    </motion.section>
  );
}
