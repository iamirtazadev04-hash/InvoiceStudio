"use client";

import { motion } from "motion/react";
import { revealItemVariants, staggerVariants } from "../../animations/variants/landing";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

const highlights = [
  { title: "No account", detail: "Start a draft in your browser", icon: "M12 3v18m9-9H3" },
  { title: "Live totals", detail: "See calculations as you edit", icon: "M4 19V5m0 14h16M8 15l3-4 3 2 5-7" },
  { title: "A4 PDF", detail: "Download a print-ready invoice", icon: "M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm7 0v5h5M8 13h7m-7 4h7" },
];

export default function Stats() {
  const reduceMotion = useReducedMotionPreference();

  return (
    <motion.section
      className="stats-section"
      aria-label="Invoice Studio capabilities"
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.35 }}
      variants={staggerVariants}
    >
      {highlights.map((item) => (
        <motion.article className="stats-item" key={item.title} variants={revealItemVariants}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={item.icon} /></svg>
          <span><strong>{item.title}</strong><small>{item.detail}</small></span>
        </motion.article>
      ))}
    </motion.section>
  );
}
