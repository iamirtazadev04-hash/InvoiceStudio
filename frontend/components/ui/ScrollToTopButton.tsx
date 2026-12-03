"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import styles from "./ScrollToTopButton.module.css";

const SHOW_AFTER = 320;

export default function ScrollToTopButton() {
  const pathname = usePathname();
  const scrollContainerRef = useRef<HTMLElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const scrollContainer = document.querySelector<HTMLElement>(
      ".app-dashboard-shell > main, .dashboard-page > .dash-main",
    );
    scrollContainerRef.current = scrollContainer;

    const updateVisibility = () => {
      const scrollTop = scrollContainer?.scrollTop ?? window.scrollY;
      setIsVisible(scrollTop > SHOW_AFTER);
    };

    const scrollTarget: HTMLElement | Window =
      scrollContainer ?? window;

    updateVisibility();
    scrollTarget.addEventListener("scroll", updateVisibility, { passive: true });

    return () => {
      scrollTarget.removeEventListener("scroll", updateVisibility);
      if (animationFrameRef.current !== null) {
        window.cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      scrollContainerRef.current = null;
    };
  }, [pathname]);

  function scrollToTop() {
    const scrollEvent = new Event("invoicestudio:scroll-to-top", {
      cancelable: true,
    });
    if (!window.dispatchEvent(scrollEvent)) return;

    const scrollTarget =
      scrollContainerRef.current ?? document.scrollingElement;
    if (!scrollTarget) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (animationFrameRef.current !== null) {
      window.cancelAnimationFrame(animationFrameRef.current);
    }

    const startTop = scrollTarget.scrollTop;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      scrollTarget.scrollTop = 0;
      animationFrameRef.current = null;
      return;
    }

    const startTime = performance.now();
    const duration = Math.min(900, Math.max(450, startTop * 0.25));
    const animate = (time: number) => {
      const progress = Math.min((time - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      scrollTarget.scrollTop = progress === 1 ? 0 : startTop * (1 - eased);

      if (progress < 1) {
        animationFrameRef.current = window.requestAnimationFrame(animate);
      } else {
        animationFrameRef.current = null;
      }
    };

    animationFrameRef.current = window.requestAnimationFrame(animate);
  }

  return (
    <button
      type="button"
      className={`${styles.button} ${isVisible ? styles.visible : ""}`}
      onClick={scrollToTop}
      aria-label="Scroll to top"
      aria-hidden={!isVisible}
      tabIndex={isVisible ? 0 : -1}
    >
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="m6.5 14.5 5.5-5.5 5.5 5.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
