"use client";

import { motion } from "motion/react";
import {
  revealItemVariants,
  staggerVariants,
} from "../../animations/variants/landing";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

const stats = [
  { title: "10M+", label: "Invoices generated" },
  { title: "99.8%", label: "Deliverability" },
  { title: "0s", label: "Account lock to get started" },
];

export default function Stats() {
  const reduceMotion = useReducedMotionPreference();

  return (
    <motion.section
      className="stats-section"
      aria-label="Invoice XD features"
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.35 }}
      variants={staggerVariants}
    >
      {stats.map((stat) => (
        <motion.div
          className="stats-item"
          key={stat.title}
          variants={revealItemVariants}
        >
          <strong>{stat.title}</strong>
          <span>{stat.label}</span>
        </motion.div>
      ))}
    </motion.section>
  );
}
