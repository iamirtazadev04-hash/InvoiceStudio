"use client";

import { useEffect, useRef, type PropsWithChildren } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP);
}

const MAIN_SELECTOR =
  ".app-workspace-outlet .app-workspace-pane, .app-workspace-outlet > main, .app-workspace-outlet > .dash-main, .app-dashboard-shell > main, .dashboard-page > .dash-main";

export default function WorkspaceRouteTransition({
  children,
}: PropsWithChildren) {
  const transitionRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const previousPathname = useRef(pathname);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    const scrollContainer = document.querySelector<HTMLElement>(MAIN_SELECTOR);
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

      const main = root.querySelector<HTMLElement>(MAIN_SELECTOR);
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
        { opacity: 0.6 },
        {
          opacity: 1,
          duration: 0.18,
          ease: "power1.out",
          clearProps: "opacity",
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
