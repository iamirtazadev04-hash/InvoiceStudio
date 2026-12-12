"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import styles from "./AdminCharts.module.css";

/** Numbers count up from 0 when they appear. */
export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 900);
      setShown(Math.round(value * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown}</>;
}

export const motion = styles;

export function ChartCard({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-solid border-[#39332d] bg-[#211f1c] p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="m-0 text-[15px] font-semibold text-[#f2ede4]">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

export type Point = { label: string; a: number; b?: number };

/** Two-series area/line chart. Series `a` is filled, series `b` is dashed. */
export function LineChart({ points, aLabel, bLabel }: { points: Point[]; aLabel: string; bLabel?: string }) {
  const id = useId();
  const width = 720;
  const height = 190;
  const max = Math.max(1, ...points.flatMap((point) => [point.a, point.b ?? 0]));
  const x = (index: number) => (points.length <= 1 ? 0 : (index / (points.length - 1)) * width);
  const y = (value: number) => height - 15 - (value / max) * (height - 40);
  const line = (pick: (point: Point) => number) =>
    points.map((point, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)} ${y(pick(point)).toFixed(1)}`).join(" ");
  const first = points[0]?.label;
  const last = points[points.length - 1]?.label;

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[190px] w-full" role="img" aria-label={`${aLabel} over time`}>
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#d6c5a7" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#d6c5a7" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3].map((row) => (
          <line key={row} x1="0" x2={width} y1={25 + row * 45} y2={25 + row * 45} stroke="#2e2a25" />
        ))}
        {points.length > 1 ? (
          <>
            <path className={styles.area} d={`${line((p) => p.a)} L${width} ${height - 15} L0 ${height - 15} Z`} fill={`url(#${id})`} />
            <path className={styles.line} pathLength={1} d={line((p) => p.a)} fill="none" stroke="#d6c5a7" strokeWidth="2.5" strokeLinejoin="round" />
            {bLabel ? (
              <path className={styles.secondLine} d={line((p) => p.b ?? 0)} fill="none" stroke="#7fcf9b" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
            ) : null}
          </>
        ) : null}
      </svg>
      <div className="mt-1 flex items-center justify-between text-[12px] text-[#81786e]">
        <span className="flex gap-4">
          <span><span className="text-[#d6c5a7]">●</span> {aLabel}</span>
          {bLabel ? <span><span className="text-[#7fcf9b]">●</span> {bLabel}</span> : null}
        </span>
        <span>{first} – {last}</span>
      </div>
    </div>
  );
}

export type Slice = { label: string; value: number; color: string };

export function Donut({ slices }: { slices: Slice[] }) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  let offset = 25;
  return (
    <div className="flex items-center gap-6">
      <svg viewBox="0 0 42 42" className={`${styles.donut} h-[140px] w-[140px] flex-none`} role="img" aria-label="Invoices by status">
        <circle cx="21" cy="21" r="15.9" fill="none" stroke="#2e2a25" strokeWidth="6" />
        {total > 0
          ? slices.map((slice) => {
              const share = (slice.value / total) * 100;
              const circle = (
                <circle
                  key={slice.label}
                  cx="21"
                  cy="21"
                  r="15.9"
                  fill="none"
                  stroke={slice.color}
                  strokeWidth="6"
                  strokeDasharray={`${share} ${100 - share}`}
                  strokeDashoffset={offset}
                />
              );
              offset -= share;
              return circle;
            })
          : null}
      </svg>
      <ul className={`${styles.rows} m-0 flex list-none flex-col gap-2 p-0 text-[13px] text-[#e6dfd4]`}>
        {slices.map((slice) => (
          <li key={slice.label}>
            <span style={{ color: slice.color }}>●</span> {slice.label}{" "}
            <span className="text-[#b8aea1]">{total ? Math.round((slice.value / total) * 100) : 0}% · {slice.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BarChart({ bars }: { bars: Array<{ label: string; value: number }> }) {
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  return (
    <div className="flex h-[150px] items-end gap-2" role="img" aria-label="New users per week">
      {bars.map((bar, index) => (
        <div key={bar.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
          <span className="text-[11px] text-[#b8aea1]">{bar.value}</span>
          <div
            className={`${styles.bar} w-full rounded-md bg-[#d6c5a7]`}
            style={{ height: `${Math.max(4, (bar.value / max) * 100)}%`, opacity: index === bars.length - 1 ? 0.6 : 1, animationDelay: `${index * 70}ms` }}
          />
          <span className="text-[10px] text-[#81786e]">{bar.label}</span>
        </div>
      ))}
    </div>
  );
}
