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
    window.scrollTo(0, 0);
    const scrollContainer = document.querySelector<HTMLElement>(
      ".app-dashboard-shell > main, .dashboard-page > .dash-main",
    );
    if (scrollContainer) scrollContainer.scrollTop = 0;
  }, [pathname]);

  useGSAP(
    () => {
      if (previousPathname.current === pathname) return;
      previousPathname.current = pathname;

      const pageContent = transitionRef.current?.querySelector<HTMLElement>(
        ".app-dashboard-shell > main, .dashboard-page > .dash-main",
      );
      if (
        !pageContent ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }

      gsap.fromTo(
        pageContent,
        { autoAlpha: 0.88 },
        {
          autoAlpha: 1,
          duration: 0.2,
          ease: "power2.out",
          clearProps: "opacity,visibility",
        },
      );
    },
    { scope: transitionRef, dependencies: [pathname], revertOnUpdate: true },
  );

  return (
    <div ref={transitionRef} className="app-route-transition">
      {children}
    </div>
  );
}
