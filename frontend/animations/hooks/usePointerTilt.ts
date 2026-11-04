"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import { useCallback, useEffect } from "react";
import { useMotionValue, useReducedMotion, useSpring } from "motion/react";

const springOptions = {
  stiffness: 210,
  damping: 24,
  mass: 0.45,
};

export function usePointerTilt(maxDegrees = 6) {
  const reduceMotion = Boolean(useReducedMotion());
  const rotateX = useSpring(useMotionValue(0), springOptions);
  const rotateY = useSpring(useMotionValue(0), springOptions);

  useEffect(() => {
    if (!reduceMotion) return;
    rotateX.set(0);
    rotateY.set(0);
  }, [reduceMotion, rotateX, rotateY]);

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (
        reduceMotion ||
        event.pointerType !== "mouse" ||
        !window.matchMedia(
          "(min-width: 761px) and (hover: hover) and (pointer: fine)",
        ).matches
      ) {
        return;
      }

      const bounds = event.currentTarget.getBoundingClientRect();
      if (bounds.width === 0 || bounds.height === 0) return;

      const horizontal = (event.clientX - bounds.left) / bounds.width;
      const vertical = (event.clientY - bounds.top) / bounds.height;

      rotateX.set((0.5 - vertical) * maxDegrees * 2);
      rotateY.set((horizontal - 0.5) * maxDegrees * 2);
    },
    [maxDegrees, reduceMotion, rotateX, rotateY],
  );

  const onPointerLeave = useCallback(() => {
    rotateX.set(0);
    rotateY.set(0);
  }, [rotateX, rotateY]);

  return {
    rotateX,
    rotateY,
    onPointerMove,
    onPointerLeave,
  };
}
