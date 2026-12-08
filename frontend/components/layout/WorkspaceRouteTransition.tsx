"use client";

import { useEffect, useRef, type PropsWithChildren } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP);
}

export default function WorkspaceRouteTransition({
  children,
}: PropsWithChildren) {
  const transitionRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const previousPathname = useRef(pathname);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    const scrollContainer = document.querySelector<HTMLElement>(
      ".app-dashboard-shell > main, .dashboard-page > .dash-main",
    );
    if (scrollContainer) scrollContainer.scrollTop = 0;
  }, [pathname]);

  useGSAP(
    () => {
      if (previousPathname.current === pathname) return;
      previousPathname.current = pathname;

      const root = transitionRef.current;
      if (
        !root ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }

      const main = root.querySelector<HTMLElement>(
        ".app-dashboard-shell > main, .dashboard-page > .dash-main",
      );
      const targets = main
        ? Array.from(main.children).filter(
            (el): el is HTMLElement =>
              el instanceof HTMLElement && !el.classList.contains("dash-topbar"),
          )
        : root.firstElementChild instanceof HTMLElement
          ? [root.firstElementChild]
          : [];

      if (targets.length === 0) return;

      gsap.killTweensOf(targets);
      gsap.fromTo(
        targets,
        { autoAlpha: 0, y: 8 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.28,
          ease: "power3.out",
          clearProps: "opacity,visibility,transform",
        },
      );
    },
    { scope: transitionRef, dependencies: [pathname] },
  );

  return (
    <div ref={transitionRef} className="app-route-transition">
      {children}
    </div>
  );
}
