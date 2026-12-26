"use client";

import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";

/*
 * Demo payment on the "Sent. Then paid." step: no money moves. Scanning stands in as a click on the
 * QR or the button, and engine.ts then stamps the sheet PAID.
 */
export default function PayDemo() {
  const card = useRef<HTMLDivElement>(null);
  const [code, setCode] = useState<{ size: number; path: string }>();
  const [paid, setPaid] = useState(false);

  // the site's own address, so a real scan lands somewhere sensible
  useEffect(() => {
    const { modules } = QRCode.create(window.location.origin, {});
    let path = "";
    for (let y = 0; y < modules.size; y++) {
      for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) path += `M${x} ${y}h1v1h-1z`;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address only exists in the browser
    setCode({ size: modules.size, path });
  }, []);

  const pay = (next: boolean) => {
    setPaid(next);
    card.current?.dispatchEvent(new CustomEvent("xd-pay", { detail: next, bubbles: true }));
  };

  return (
    <div
      ref={card}
      className="pointer-events-auto absolute top-[610px] right-[calc(52px_-_var(--out))] hidden items-center gap-4 rounded-2xl bg-white p-3.5 text-(--ink) shadow-[0_18px_40px_-18px_rgba(40,28,20,.6)] in-data-[step=2]:flex max-[819.98px]:top-[706px] max-[819.98px]:right-auto max-[819.98px]:left-1/2 max-[819.98px]:-translate-x-1/2 max-[819.98px]:gap-3 max-[819.98px]:p-2"
    >
      <button type="button" onClick={() => pay(true)} disabled={paid} aria-label="Scan to pay (demo)" className="shrink-0 disabled:opacity-35">
        {code && (
          <svg viewBox={`0 0 ${code.size} ${code.size}`} shapeRendering="crispEdges" className="block h-[104px] w-[104px] max-[819.98px]:h-[56px] max-[819.98px]:w-[56px]">
            <path d={code.path} fill="currentColor" />
          </svg>
        )}
      </button>
      <div className="flex w-[150px] flex-col items-start gap-1.5" aria-live="polite">
        <p className="text-[17px] leading-tight font-bold max-[819.98px]:text-[14px]">{paid ? "✓ Paid" : "Scan to pay"}</p>
        <p className="text-[12.5px] leading-snug text-(--muted) max-[819.98px]:hidden">Demo only. No money is taken.</p>
        <button
          type="button"
          onClick={() => pay(!paid)}
          className="rounded-full bg-(--ink) px-4 py-1.5 text-[13px]! font-semibold! text-white!"
        >
          {paid ? "Reset" : "Pay now"}
        </button>
      </div>
    </div>
  );
}
