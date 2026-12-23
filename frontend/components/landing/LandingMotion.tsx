"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import type Lenis from "lenis";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

interface LandingMotionProps {
  children: ReactNode;
}

export default function LandingMotion({ children }: LandingMotionProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    // Arriving on a link like /#features: go straight to that section. Scrolling to the top first (or
    // afterwards) is what made the page land on the section and then jump back up.
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) {
      const goToSection = () => {
        const target = document.getElementById(id);
        if (!target) return;
        const top = target.getBoundingClientRect().top + window.scrollY - 104;
        if (Math.abs(top - window.scrollY) > 3) window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
      };
      goToSection();
      // Fonts, images and the loader change the layout while the page settles, so line up again.
      const timers = [300, 1200].map((ms) => window.setTimeout(goToSection, ms));
      window.addEventListener("load", goToSection, { once: true });
      return () => {
        timers.forEach(window.clearTimeout);
        window.removeEventListener("load", goToSection);
      };
    }
    window.dispatchEvent(new Event("invoicestudio:scroll-to-top"));
  }, [pathname]);

  useGSAP(
    () => {
      let isCancelled = false;
      let lenisInstance: Lenis | null = null;
      let tickerCallback: ((time: number) => void) | null = null;
      let handleAnchorClick: ((e: MouseEvent) => void) | null = null;
      let handleScrollToTop: ((e: Event) => void) | null = null;
      const wrapper = containerRef.current;

      const init = async () => {
        const isFinePointer = window.matchMedia("(pointer: fine)").matches;
        const prefersReducedMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;

        if (!isFinePointer || prefersReducedMotion || isCancelled) {
          return;
        }

        const { default: Lenis } = await import("lenis");
        if (isCancelled) return;

        const lenis = new Lenis({
          // Time-based easing glides to a stop instead of stepping with every wheel notch.
          duration: 1.2,
          easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          wheelMultiplier: 0.9,
          smoothWheel: true,
          syncTouch: false,
        });
        lenisInstance = lenis;

        lenis.on("scroll", ScrollTrigger.update);
        handleScrollToTop = (event: Event) => {
          event.preventDefault();
          lenis.scrollTo(0, {
            duration: 1.1,
            easing: (t: number) => 1 - Math.pow(1 - t, 3),
            lock: true,
            force: true,
            onComplete: () => {
              if (window.scrollY > 1) {
                lenis.scrollTo(0, { immediate: true, force: true });
              }
            },
          });
        };
        window.addEventListener("invoicestudio:scroll-to-top", handleScrollToTop);

        tickerCallback = (time: number) => {
          lenis.raf(time * 1000);
        };
        gsap.ticker.add(tickerCallback);
        gsap.ticker.lagSmoothing(0);

        handleAnchorClick = (e: MouseEvent) => {
          const target = (e.target as HTMLElement).closest<HTMLAnchorElement>(
            'a[href*="#"]'
          );
          if (!target) return;
          const targetUrl = new URL(target.href, window.location.href);
          if (
            !targetUrl.hash ||
            targetUrl.origin !== window.location.origin ||
            targetUrl.pathname !== window.location.pathname ||
            targetUrl.search !== window.location.search
          ) return;
          const targetEl = document.getElementById(targetUrl.hash.slice(1));
          if (!targetEl) return;

          e.preventDefault();
          ScrollTrigger.refresh();
          const headerOffset = 104;
          const top = targetEl.getBoundingClientRect().top + window.scrollY - headerOffset;
          const maxTop = Math.max(
            0,
            document.documentElement.scrollHeight - window.innerHeight
          );
          const destination = Math.min(Math.max(top, 0), maxTop);
          // Longer trips take longer, and the ease-in-out starts and lands gently instead of rushing off the line.
          const distance = Math.abs(destination - window.scrollY);
          lenis.scrollTo(destination, {
            duration: Math.min(2.2, Math.max(0.9, 0.7 + distance / 2600)),
            easing: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
            onComplete: () => {
              const correction = targetEl.getBoundingClientRect().top - headerOffset;
              if (Math.abs(correction) > 2) {
                lenis.scrollTo(lenis.scroll + correction, {
                  immediate: true,
                  force: true,
                });
              }
            },
          });
          window.history.pushState(
            null,
            "",
            `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`
          );
        };

        wrapper?.addEventListener("click", handleAnchorClick);

        // Safe leaf targets for subtle parallax scrub
        const targets = [
          { selector: ".pillars-title", y: -20 },
          { selector: ".delivery-copy h2", y: -20 },
          { selector: ".faq-heading h2", y: -20 },
          { selector: ".pillar-shape", y: -14 },
          { selector: ".faq-glow", y: -22 },
        ];

        targets.forEach(({ selector, y }) => {
          const elements = gsap.utils.toArray<HTMLElement>(
            selector,
            wrapper || undefined
          );
          elements.forEach((el) => {
            gsap.fromTo(
              el,
              { y: 0 },
              {
                y,
                ease: "none",
                scrollTrigger: {
                  trigger: el,
                  start: "top bottom",
                  end: "bottom top",
                  scrub: 0.8,
                },
              }
            );
          });
        });

        if (document.fonts?.ready) {
          document.fonts.ready.then(() => {
            if (!isCancelled) {
              ScrollTrigger.refresh();
            }
          });
        }
      };

      init();

      return () => {
        isCancelled = true;
        if (tickerCallback) {
          gsap.ticker.remove(tickerCallback);
        }
        if (lenisInstance) {
          lenisInstance.destroy();
        }
        if (handleAnchorClick && wrapper) {
          wrapper.removeEventListener("click", handleAnchorClick);
        }
        if (handleScrollToTop) {
          window.removeEventListener(
            "invoicestudio:scroll-to-top",
            handleScrollToTop,
          );
        }
      };
    },
    { scope: containerRef }
  );

  return <div ref={containerRef}>{children}</div>;
}
