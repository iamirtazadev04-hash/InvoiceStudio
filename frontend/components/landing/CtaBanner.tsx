"use client";

import { motion } from "motion/react";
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
        <h2>
          <span>Ready to elevate your </span>
          <span>billing standard?</span>
        </h2>
        <p>
          Create professional invoices, simplify delivery, and give every
          transaction
          <br />
          a better presentation.
        </p>
      </div>
      <motion.a
        className="button-gold cta-button"
        href="/create?template=executive"
        whileHover={reduceMotion ? undefined : { scale: 1.025 }}
        whileTap={reduceMotion ? undefined : { scale: 0.98 }}
      >
        <span>Get Started Free - No Credit Card Required</span>
        <img
          src="/figma/arrow-button.svg"
          width="24"
          height="24"
          alt=""
        />
      </motion.a>
    </motion.section>
  );
}
