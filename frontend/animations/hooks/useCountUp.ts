"use client";

import { useEffect, useRef } from "react";
import {
  animate,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";

export function useCountUp(target: number, suffix = "", decimals = 0) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.6 });
  const shouldReduceMotion = useReducedMotion();
  const progress = useMotionValue(0);
  const value = useTransform(
    progress,
    (current) => `${current.toFixed(decimals)}${suffix}`,
  );

  useEffect(() => {
    if (!isInView) return;
    if (shouldReduceMotion) {
      progress.set(target);
      return;
    }

    const controls = animate(progress, target, {
      duration: 1,
      ease: "easeOut",
    });

    return () => controls.stop();
  }, [isInView, progress, shouldReduceMotion, target]);

  return { ref, value };
}
