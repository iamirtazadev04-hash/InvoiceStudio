"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent, ReactNode } from "react";

const STEPS = [
  { title: "Sent", meta: "May 1", badge: "Sent" },
  { title: "Reminder", meta: "Auto, May 8", badge: "Reminder sent" },
  { title: "Viewed", meta: "May 9", badge: "Viewed" },
  { title: "Paid", meta: "Card, May 12", badge: "Paid" },
] as const;

const PAYMENTS = [
  { initial: "F", name: "Fernwood Studio", note: "Instant transfer", amount: "-$1,150.00", status: "Sent" },
  { initial: "L", name: "Lumen Print Co.", note: "Wire, domestic", amount: "-$640.00", status: "Sent" },
  { initial: "G", name: "Greenline Supply", note: "Express ACH, same day", amount: "-$1,284.50", status: "Sent" },
  { initial: "K", name: "Kestrel Insurance", note: "ACH, insurance", amount: "-$212.00", status: "Sent" },
  { initial: "N", name: "Northgate Leasing", note: "Check, equipment", amount: "-$410.00", status: "Mailed" },
] as const;

const DISPLAY = "[font-family:var(--display)]";
const CARD =
  "rounded-[18px] border border-[rgba(214,197,167,0.16)] bg-[#2b2926] shadow-[0_30px_60px_rgba(0,0,0,0.35)]";

/** Fades and lifts its children in the first time they scroll into view. */
function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none ${
        shown ? "translate-y-0 opacity-100" : "translate-y-7 opacity-0 motion-reduce:translate-y-0 motion-reduce:opacity-100"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export default function MoneyInOut() {
  const [step, setStep] = useState(-1); // -1 = loop has not reached the first step yet
  const [tilt, setTilt] = useState<{ x: number; y: number; on: boolean }>({ x: 50, y: 0, on: false });
  const cardRef = useRef<HTMLDivElement>(null);

  // Status timeline loop: Sent -> Reminder -> Viewed -> Paid, hold, restart.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStep(STEPS.length - 1);
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const run = (next: number) => {
      if (next >= STEPS.length) {
        timer = setTimeout(() => {
          setStep(-1);
          timer = setTimeout(() => run(0), 600);
        }, 2200);
        return;
      }
      setStep(next);
      timer = setTimeout(() => run(next + 1), 1300);
    };
    timer = setTimeout(() => run(0), 800);
    return () => clearTimeout(timer);
  }, []);

  function onMove(event: MouseEvent<HTMLDivElement>) {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    setTilt({
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
      on: true,
    });
  }

  const paid = step === STEPS.length - 1;
  const cardStyle: CSSProperties = tilt.on
    ? { transform: `rotateX(${(50 - tilt.y) * 0.1}deg) rotateY(${(tilt.x - 50) * 0.12}deg)` }
    : { transform: "rotateX(0deg) rotateY(0deg)" };

  return (
    <section
      aria-labelledby="money-in-out-heading"
      className="relative mx-auto mt-[80px] w-[var(--page-width,calc(100%-48px))] text-[#f2ede4]"
    >
      <h2 id="money-in-out-heading" className="sr-only">Money in and out</h2>

      <div className="grid grid-cols-1 items-start gap-9 min-[861px]:grid-cols-2">
        {/* Money in */}
        <div>
          <Reveal className="mb-5 text-center text-[11px] font-semibold tracking-[0.16em] text-[#b8aea1]">MONEY IN</Reveal>
          <div className="[perspective:1200px]" onMouseMove={onMove} onMouseLeave={() => setTilt((t) => ({ ...t, on: false }))}>
            <Reveal>
              <div
                ref={cardRef}
                style={cardStyle}
                className={`${CARD} relative overflow-hidden p-[28px_26px_30px] transition-transform duration-[250ms] ease-out will-change-transform motion-reduce:transition-none`}
              >

                <div className="flex items-center gap-3.5">
                  <div className={`${DISPLAY} grid size-[46px] place-items-center rounded-xl bg-[#d6c5a7] text-[16px] text-[#171615]`}>IXD</div>
                  <div>
                    <div className={`${DISPLAY} text-[16px]`}>Jackson Studio</div>
                    <div className="mt-0.5 text-[13px] text-[#b8aea1]">jacksonstudio.co</div>
                  </div>
                  <div
                    className={`ml-auto rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors duration-500 ${
                      paid ? "bg-[rgba(125,219,163,0.14)] text-[#7ddba3]" : "bg-[#38332c] text-[#d8cfc2]"
                    }`}
                  >
                    <span className="mr-1.5 inline-block size-[7px] rounded-full bg-current align-[1px]" />
                    {STEPS[Math.max(step, 0)].badge}
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-x-5 gap-y-4 text-[14px] leading-[1.45]">
                  <div>
                    <div className="mb-1 text-[12px] text-[#b8aea1]">Billed to</div>
                    Acme Studio LLC<br /><small className="text-[12px] text-[#b8aea1]">accounts@acmestudio.com</small>
                  </div>
                  <div>
                    <div className="mb-1 text-[12px] text-[#b8aea1]">Invoice</div>
                    #INV-042
                  </div>
                  <div>
                    <div className="mb-1 text-[12px] text-[#b8aea1]">Issued</div>
                    May 1, 2026
                  </div>
                  <div>
                    <div className="mb-1 text-[12px] text-[#b8aea1]">Due</div>
                    May 15, 2026
                  </div>
                </div>

                <div className="mt-[22px]">
                  <div className="grid grid-cols-[1fr_50px_90px] items-center gap-2 border-b border-[rgba(214,197,167,0.16)] pb-2.5 text-[12px] text-[#b8aea1]">
                    <span>Description</span><span className="text-center">Qty</span><span className="text-right">Amount</span>
                  </div>
                  {[
                    { name: "Brand identity", sub: "Phase 1 of 2", amount: "$1,250.00" },
                    { name: "Additional design work", sub: "$125.00 per item", amount: "$125.00" },
                  ].map((row) => (
                    <div key={row.name} className="grid grid-cols-[1fr_50px_90px] items-center gap-2 border-b border-[rgba(214,197,167,0.16)] py-3.5 text-[14px]">
                      <div>{row.name}<div className="mt-[3px] text-[12px] text-[#b8aea1]">{row.sub}</div></div>
                      <div className="text-center">1</div>
                      <div className="text-right">{row.amount}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-3.5 text-[14px] text-[#d8cfc2]">
                  <div className="flex justify-between py-1"><span>Subtotal</span><span>$1,375.00</span></div>
                  <div className="flex justify-between py-1"><span>Tax (10%)</span><span>$137.50</span></div>
                </div>
                <div className="mt-3 flex items-baseline justify-between border-t border-[rgba(214,197,167,0.16)] pt-3.5">
                  <span className={`${DISPLAY} text-[15px]`}>Total due</span>
                  <span className={`${DISPLAY} text-[26px] tracking-[-0.02em]`}>{paid ? "$0.00" : "$1,512.50"}</span>
                </div>

                <div className="relative mt-[26px] px-1">
                  <div className="absolute inset-x-3.5 top-2 h-0.5 overflow-hidden rounded-sm bg-[#38332c]">
                    <div
                      className="absolute inset-0 origin-left bg-[#d6c5a7] transition-transform duration-700 ease-[cubic-bezier(0.4,0,0.2,1)]"
                      style={{ transform: `scaleX(${Math.max(step, 0) / (STEPS.length - 1)})` }}
                    />
                  </div>
                  <div className="relative grid grid-cols-4">
                    {STEPS.map((item, index) => {
                      const on = index <= step;
                      return (
                        <div key={item.title} className="flex flex-col items-start gap-2">
                          <div
                            className={`size-4 rounded-full border-2 transition-all duration-500 ${
                              on ? "border-[#d6c5a7] bg-[#d6c5a7]" : "border-[#6b6256] bg-[#2b2926]"
                            } ${index === step ? "scale-125 shadow-[0_0_0_6px_rgba(214,197,167,0.16)]" : ""}`}
                          />
                          <div className={`transition-opacity duration-500 ${on ? "opacity-100" : "opacity-45"}`}>
                            <div className={`${DISPLAY} text-[13px]`}>{item.title}</div>
                            <div className="text-[12px] text-[#b8aea1]">{item.meta}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>

        {/* Money out */}
        <div>
          <Reveal delay={80} className="mb-5 text-center text-[11px] font-semibold tracking-[0.16em] text-[#b8aea1]">MONEY OUT</Reveal>
          <div className={`${CARD} overflow-hidden`}>
            <Reveal delay={120} className="flex items-center justify-between border-b border-[rgba(214,197,167,0.16)] px-[22px] py-5">
              <b className={`${DISPLAY} text-[16px] font-normal`}>Payments</b>
              <span className="text-[13px] text-[#b8aea1]">Money out</span>
            </Reveal>
            {PAYMENTS.map((payment, index) => (
              <Reveal
                key={payment.name}
                delay={180 + index * 60}
                className="flex items-center gap-3.5 border-b border-[rgba(214,197,167,0.16)] px-[22px] py-4 transition-colors last:border-b-0 hover:bg-[#322f2b]"
              >
                <div className="grid size-9 shrink-0 place-items-center rounded-full bg-[#38332c] text-[14px] font-semibold text-[#d8cfc2]">{payment.initial}</div>
                <div className="min-w-0 flex-1">
                  <b className="block text-[14px] font-semibold">{payment.name}</b>
                  <small className="text-[12px] text-[#b8aea1]">{payment.note}</small>
                </div>
                <div className="text-right">
                  <b className="block text-[14px] font-semibold">{payment.amount}</b>
                  <span
                    className={`mt-1 inline-block rounded-full px-[9px] py-[3px] text-[11px] font-semibold ${
                      payment.status === "Mailed" ? "bg-[#38332c] text-[#d8cfc2]" : "bg-[rgba(125,219,163,0.14)] text-[#7ddba3]"
                    }`}
                  >
                    {payment.status}
                  </span>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>

      <Reveal delay={500} className="mt-6 flex justify-end">
        <div className="flex items-center gap-2 rounded-full border border-[rgba(214,197,167,0.16)] bg-[#2b2926] px-4 py-2.5 text-[13px] font-semibold shadow-[0_10px_24px_rgba(0,0,0,0.35)]">
          <i className="inline-block size-4 bg-[#d6c5a7] [clip-path:polygon(50%_0,62%_38%,100%_50%,62%_62%,50%_100%,38%_62%,0_50%,38%_38%)]" />
          Ask Invoice XD Assist
        </div>
      </Reveal>
    </section>
  );
}
