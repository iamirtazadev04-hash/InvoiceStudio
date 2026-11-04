"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";

export function useReducedMotionPreference() {
  const preference = useReducedMotion();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  return hydrated && Boolean(preference);
}
