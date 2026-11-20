"use client";

import { motion } from "motion/react";
import { useCountUp } from "../../animations/hooks/useCountUp";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";
import { revealVariants } from "../../animations/variants/landing";

const stats = [
  { value: 10, suffix: "M+", decimals: 0, label: "Invoices\ngenerated" },
  { value: 99.8, suffix: "%", decimals: 1, label: "Deliverability" },
  { value: 0, suffix: "s", decimals: 0, label: "Account lock\nto get started" },
];

function AnimatedStatValue({
  value,
  suffix,
  decimals = 0,
}: {
  value: number;
  suffix: string;
  decimals?: number;
}) {
  const { ref, value: displayValue } = useCountUp(value, suffix, decimals);

  return (
    <strong>
      <motion.span ref={ref}>{displayValue}</motion.span>
    </strong>
  );
}

export default function Stats() {
  const reduceMotion = useReducedMotionPreference();

  return (
    <motion.section
      className="stats-section"
      aria-label="InvoiceStudio statistics"
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.6 }}
      variants={revealVariants}
    >
      {stats.map((stat) => (
        <div className="stats-item" key={stat.label}>
          <AnimatedStatValue
            value={stat.value}
            suffix={stat.suffix}
            decimals={stat.decimals}
          />
          <span>{stat.label}</span>
        </div>
      ))}
    </motion.section>
  );
}
