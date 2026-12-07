"use client";

import { motion } from "motion/react";
import {
  revealItemVariants,
  staggerVariants,
} from "../../animations/variants/landing";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

const stats = [
  { title: "Live preview", label: "See your invoice as you edit" },
  { title: "PDF download", label: "Save a polished invoice" },
  { title: "Flexible delivery", label: "Share by email or WhatsApp" },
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
