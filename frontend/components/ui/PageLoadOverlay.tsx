"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import ParticleLogoLoader from "./ParticleLogoLoader";
import { shouldSkipLoader } from "./skipLoader";

/** Shortest time the loader stays up on a fresh page load, so the logo animation is seen, not flashed. */
const MIN_VISIBLE_MS = 2700;
/** Never keep the page hidden longer than this, even if the browser never reports the load as finished. */
const MAX_VISIBLE_MS = 6000;
const FADE_MS = 450;

// Only a real page load shows the overlay; moving back to this page inside the app does not.
let dismissedThisLoad = false;

/** Full-screen Invoice XD loader shown while the page loads, then faded out. */
export default function PageLoadOverlay() {
  const [visible, setVisible] = useState(true);
  const [leaving, setLeaving] = useState(false);

  useLayoutEffect(() => {
    if (dismissedThisLoad || shouldSkipLoader()) setVisible(false);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const html = document.documentElement;
    const previousOverflow = html.style.overflow;
    html.style.overflow = "hidden";

    const started = performance.now();
    let done = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const finish = () => {
      if (done) return;
      done = true;
      dismissedThisLoad = true;
      setLeaving(true);
      timers.push(setTimeout(() => setVisible(false), FADE_MS));
    };
    const whenReady = () => {
      const wait = Math.max(0, MIN_VISIBLE_MS - (performance.now() - started));
      timers.push(setTimeout(finish, wait));
    };

    if (document.readyState === "complete") whenReady();
    else window.addEventListener("load", whenReady, { once: true });
    timers.push(setTimeout(finish, MAX_VISIBLE_MS));

    return () => {
      window.removeEventListener("load", whenReady);
      timers.forEach(clearTimeout);
      html.style.overflow = previousOverflow;
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      aria-busy={!leaving}
      className="fixed inset-0 z-[10000] grid place-items-center bg-[#171615] transition-opacity ease-out"
      style={{ opacity: leaving ? 0 : 1, transitionDuration: `${FADE_MS}ms`, pointerEvents: leaving ? "none" : "auto" }}
    >
      <ParticleLogoLoader size={240} label="Loading Invoice XD…" />
    </div>
  );
}
