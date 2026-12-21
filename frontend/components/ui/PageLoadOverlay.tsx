"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import ParticleLogoLoader from "./ParticleLogoLoader";
import { shouldSkipLoader } from "./skipLoader";

/** Never keep the page hidden longer than this, even if the browser never reports the load as finished. */
const MAX_VISIBLE_MS = 7500;
const FADE_MS = 450;

// Only a real page load shows the overlay; moving back to this page inside the app does not.
let dismissedThisLoad = false;

/** Full-screen Invoice XD loader shown while the page loads, then faded out. */
export default function PageLoadOverlay() {
  const [visible, setVisible] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const readyRef = useRef(false);
  const settleRef = useRef<() => void>(() => {});

  useLayoutEffect(() => {
    if (dismissedThisLoad || shouldSkipLoader()) setVisible(false);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const html = document.documentElement;
    const previousOverflow = html.style.overflow;
    html.style.overflow = "hidden";

    let done = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const finish = () => {
      if (done) return;
      done = true;
      dismissedThisLoad = true;
      setLeaving(true);
      timers.push(setTimeout(() => setVisible(false), FADE_MS));
    };
    // Leave only on a settled logo: the loader calls onSettled once per loop, and we go if the page is ready by then.
    const whenReady = () => {
      readyRef.current = true;
    };
    settleRef.current = () => {
      if (readyRef.current) finish();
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
      className="fixed inset-0 z-[10000] grid place-items-center bg-[#f1ece6] transition-opacity ease-out"
      style={{ opacity: leaving ? 0 : 1, transitionDuration: `${FADE_MS}ms`, pointerEvents: leaving ? "none" : "auto" }}
    >
      <ParticleLogoLoader size={240} label="Loading Invoice XD…" onSettled={() => settleRef.current()} />
    </div>
  );
}
