"use client";

import { useEffect, useRef, type ReactNode } from "react";

/* The small objects floating behind the hero invoices: coins, a paid tick and a receipt. */

function Coin({ sign, id, stops, rim }: { sign: string; id: string; stops: [string, string]; rim: { fill: string; stroke: string } }) {
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={stops[0]} />
          <stop offset="1" stopColor={stops[1]} />
        </linearGradient>
      </defs>
      <circle cx="50" cy="54" r="45" className={rim.fill} />
      <circle cx="50" cy="49" r="45" fill={`url(#${id})`} />
      <circle cx="50" cy="49" r="35" className={`fill-none stroke-3 opacity-55 ${rim.stroke}`} />
      <text x="50" y="65" textAnchor="middle" className={`font-[Archivo,Arial] font-bold ${sign.length > 1 ? "text-[32px]" : "text-[46px]"} ${rim.fill}`}>
        {sign}
      </text>
    </>
  );
}

/* position (share of the hero), size (design units on desktop, px on phones), tilt */
const BITS: { at: string; art: ReactNode }[] = [
  {
    at: "left-[10%] top-[21%] size-[calc(104*var(--u))] rotate-[-18deg] max-[819.98px]:size-[57px]",
    art: <Coin sign="$" id="bit-gold" stops={["#ffe9a8", "#e2a63a"]} rim={{ fill: "fill-[#9a6414]", stroke: "stroke-[#9a6414]" }} />,
  },
  {
    at: "left-[87.5%] top-[17%] size-[calc(92*var(--u))] rotate-[22deg] max-[819.98px]:hidden",
    art: <Coin sign="€" id="bit-silver" stops={["#fff", "#cfd6e6"]} rim={{ fill: "fill-[#5b6788]", stroke: "stroke-[#5b6788]" }} />,
  },
  {
    at: "left-[5.5%] top-[71%] size-[calc(82*var(--u))] rotate-[12deg] max-[819.98px]:size-[45px]",
    art: (
      <>
        <path d="M20 12a6 6 0 0 1 6-6h48a6 6 0 0 1 6 6v80l-7.5-8-7.5 8-7.5-8-7.5 8-7.5-8-7.5 8-7.5-8-7.5 8z" className="fill-[#fffdf8]" />
        <path d="M31 24h38M31 38h38M31 52h24" className="stroke-[#a8906b] stroke-5 [stroke-linecap:round]" />
        <rect x="31" y="63" width="38" height="12" rx="4" className="fill-[#1c1916]" />
      </>
    ),
  },
  {
    at: "left-[70%] top-[11.5%] size-[calc(74*var(--u))] rotate-[-10deg] max-[819.98px]:hidden",
    art: (
      <>
        <circle cx="50" cy="50" r="44" className="fill-[#2f9384]" />
        <path d="m29 52 14 14 28-31" className="fill-none stroke-white stroke-9 [stroke-linecap:round] [stroke-linejoin:round]" />
      </>
    ),
  },
  {
    at: "left-[23.5%] top-[86.5%] size-[calc(70*var(--u))] rotate-[16deg] max-[819.98px]:hidden",
    art: <Coin sign="Rs" id="bit-copper" stops={["#ffd9b0", "#d98246"]} rim={{ fill: "fill-[#7d3c14]", stroke: "stroke-[#7d3c14]" }} />,
  },
];

export default function HeroBits() {
  const layer = useRef<HTMLDivElement>(null);

  // each one drifts at its own pace
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const drifting = Array.from(layer.current?.children ?? [], (bit, i) =>
      bit.animate([{ transform: "none" }, { transform: `translate(${i % 2 ? 14 : -12}px, ${-(22 + 3 * i)}px) rotate(${i % 2 ? 12 : -10}deg)` }], {
        duration: 3500 + 450 * i,
        direction: "alternate",
        iterations: Infinity,
        easing: "ease-in-out",
      }),
    );
    return () => drifting.forEach((animation) => animation.cancel());
  }, []);

  return (
    <div ref={layer} aria-hidden="true" className="pointer-events-none absolute inset-0 z-3">
      {BITS.map((bit) => (
        <svg key={bit.at} viewBox="0 0 100 100" className={`absolute ${bit.at}`}>
          {bit.art}
        </svg>
      ))}
    </div>
  );
}
