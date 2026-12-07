"use client";

import { motion } from "motion/react";
import {
  revealItemVariants,
  staggerVariants,
} from "../../animations/variants/landing";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

export default function AuthHighlight() {
  const reduceMotion = useReducedMotionPreference();

  return (
    <motion.section
      className="auth-highlight"
      aria-labelledby="auth-highlight-title"
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.35 }}
      variants={staggerVariants}
    >
      <motion.h2 id="auth-highlight-title" variants={revealItemVariants}>
        Create, Manage, and Send Invoices with Ease.
      </motion.h2>
      <motion.p
        className="auth-highlight-description"
        variants={revealItemVariants}
      >
        Invoice generator makes billing feel effortless. Creating professional
        invoices and sharing them with clients has never been this simple.
      </motion.p>
      <motion.div
        className="auth-highlight-author"
        variants={revealItemVariants}
      >
        <motion.span
          className="auth-highlight-avatar"
          aria-hidden="true"
          whileHover={reduceMotion ? undefined : { scale: 1.08 }}
          transition={{ type: "spring", stiffness: 320, damping: 20 }}
        >
          IA
        </motion.span>
        <span className="auth-highlight-author-copy">
          <strong>Imam Athaya</strong>
          <small>Head of Design, Mokanata Studio</small>
        </span>
      </motion.div>
    </motion.section>
  );
}
