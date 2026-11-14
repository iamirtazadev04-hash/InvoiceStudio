---
name: gsap
description: >-
  Expert GSAP (GreenSock) animation guidelines for React 19, Next.js App Router,
  and modern web interfaces. Use whenever creating, enhancing, or debugging
  animations, page transitions, micro-interactions, timelines, or scroll-driven
  effects with GSAP and its plugins (ScrollTrigger, Flip, Observer, etc.).
---

# GSAP Animation Guidelines (Next.js & React 19)

This skill provides best practices, patterns, and safety rules for implementing GSAP animations in Next.js (App Router) and React 19 applications.

---

## 1. Core Rule: React 19 & Next.js Compatibility

1. **Always Use Client Components**: Any file using GSAP must include `"use client";` at the very top since GSAP interacts directly with DOM elements and `window`.
2. **Always Use `useGSAP` Hook**: Import from `@gsap/react`. Do NOT use raw `useEffect` for GSAP animations unless `useGSAP` cannot be used.
   * `useGSAP` handles animation cleanup, context scoping, and prevents memory leaks automatically when components unmount or re-render.
3. **Register Plugins Safely**: When importing GSAP plugins (like `ScrollTrigger`, `TextPlugin`), register them once:
   ```ts
   "use client";
   import gsap from "gsap";
   import { useGSAP } from "@gsap/react";
   import { ScrollTrigger } from "gsap/ScrollTrigger";

   if (typeof window !== "undefined") {
     gsap.registerPlugin(useGSAP, ScrollTrigger);
   }
   ```

---

## 2. Standard Pattern: Scoped Animation with `useGSAP`

Always pass a `scope` (container `ref`) to `useGSAP`. This allows using child class/tag selectors safely without colliding with other components on the page.

```tsx
"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

export function HeroBanner() {
  const container = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      // Scoped selector: only targets .fade-item inside container
      gsap.from(".fade-item", {
        opacity: 0,
        y: 20,
        stagger: 0.1,
        duration: 0.8,
        ease: "power2.out",
      });
    },
    { scope: container }
  );

  return (
    <div ref={container} className="hero-section">
      <h1 className="fade-item text-4xl font-bold">Welcome</h1>
      <p className="fade-item text-gray-500">Fast, invoice creation made simple.</p>
    </div>
  );
}
```

---

## 3. ScrollTrigger Best Practices

When using `ScrollTrigger`:
- Always use `useGSAP` with scope. When the component unmounts, `useGSAP` automatically kills the associated ScrollTrigger instances.
- If dynamic content loads or layout shifts happen, refresh triggers via `ScrollTrigger.refresh()`.

```tsx
useGSAP(
  () => {
    gsap.from(".card", {
      scrollTrigger: {
        trigger: ".card-grid",
        start: "top 80%",
        toggleActions: "play none none reverse",
      },
      opacity: 0,
      scale: 0.95,
      duration: 0.6,
      stagger: 0.15,
      ease: "power1.out",
    });
  },
  { scope: container }
);
```

---

## 4. Timelines and Interactive Controls

For animations that trigger on events (e.g. click, hover):
- Create a timeline or tween inside `useGSAP` and assign it to a ref or state if you need to call `.play()`, `.reverse()`, or `.restart()`.
- Use `dependencies` option in `useGSAP` (second parameter object: `{ scope: container, dependencies: [stateVar] }`) if animation needs to re-run on state change.

```tsx
const container = useRef<HTMLDivElement>(null);
const tl = useRef<gsap.core.Timeline | null>(null);

useGSAP(
  () => {
    tl.current = gsap
      .timeline({ paused: true })
      .to(".drawer", { x: 0, duration: 0.4, ease: "power3.inOut" });
  },
  { scope: container }
);

const handleOpen = () => tl.current?.play();
const handleClose = () => tl.current?.reverse();
```

---

## 5. Performance & Accessibility (Reduced Motion)

1. **GPU Acceleration**: Prefer animating `transform` (e.g., `x`, `y`, `scale`, `rotation`) and `opacity`. Avoid animating layout-triggering properties like `top`, `left`, `width`, or `height` unless strictly necessary.
2. **Respect `prefers-reduced-motion`**:
   ```ts
   const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
   if (prefersReducedMotion) {
     // skip animation or reduce duration to 0
   }
   ```
