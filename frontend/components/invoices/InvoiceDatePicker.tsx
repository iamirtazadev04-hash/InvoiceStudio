"use client";

import { useEffect, useRef, useState } from "react";
import { DayPicker } from "react-day-picker";
import { isValidIsoDate } from "../../lib/invoice/dateInput";

interface InvoiceDatePickerProps {
  id: string;
  label: string;
  value: string;
  minIso?: string;
  /** One-tap choices counted in days from `minIso`, e.g. payment terms on the due date. */
  quickDays?: number[];
  onChange: (iso: string) => void;
  triggerClassName: string;
  labelClassName: string;
  iconClassName: string;
}

function toIso(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function fromIso(value: string): Date | undefined {
  if (!isValidIsoDate(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function formatDisplayDate(date: Date | undefined): string {
  if (!date) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}

// The global `button` rule is unlayered, so text size and colour utilities on buttons need `!`.
const navButton =
  "pointer-events-auto grid h-7 w-7 cursor-pointer place-items-center rounded-full border border-solid border-white/10 bg-white/[0.04] p-0 text-[#957551]! transition-all hover:scale-105 hover:border-[#a8906b]/70 hover:bg-[#1c1916]/15 active:scale-95 aria-disabled:cursor-not-allowed aria-disabled:opacity-40";

const calendarClassNames = {
  root: "w-full select-none",
  months: "relative",
  month: "w-full",
  nav: "pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between",
  button_previous: navButton,
  button_next: navButton,
  chevron: "h-3.5 w-3.5 fill-current",
  month_caption: "flex h-7 items-center justify-center",
  caption_label: "text-[13px] font-semibold tracking-wide text-[#1c1916]",
  month_grid: "mt-2 w-full table-fixed border-collapse",
  weekdays: "",
  weekday: "h-6 p-0 text-center text-[9px] font-semibold uppercase tracking-wider text-[#6b645c]",
  week: "",
  day: "p-0 text-center",
  day_button:
    "mx-auto grid h-[30px] w-[30px] cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 text-[12px]! text-[#1c1916]! transition-colors hover:bg-[#1c1916]/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#d6c5a7] disabled:cursor-not-allowed disabled:bg-transparent disabled:text-[#5c554c]!",
  outside: "[&>button]:text-[#6b645c]!",
  today: "[&>button]:ring-1 [&>button]:ring-inset [&>button]:ring-[#d6c5a7]/60",
  selected:
    "[&>button]:bg-[#a67c3d]! [&>button]:font-semibold! [&>button]:text-white! [&>button]:shadow-[0_2px_6px_rgba(166,124,61,0.24)] hover:[&>button]:bg-[#8f6834]!",
};

const chip =
  "cursor-pointer rounded-full border border-solid border-white/10 bg-transparent px-2.5 py-0.5 text-[11px]! font-medium! text-[#957551]! transition-colors hover:border-[#a8906b]/60 hover:bg-[#1c1916]/10 disabled:cursor-not-allowed disabled:opacity-40";

export default function InvoiceDatePicker({
  id,
  label,
  value,
  minIso,
  quickDays,
  onChange,
  triggerClassName,
  labelClassName,
  iconClassName,
}: InvoiceDatePickerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const selectedDate = fromIso(value);
  const minDate = fromIso(minIso ?? "");
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => selectedDate ?? new Date());

  useEffect(() => {
    const date = fromIso(value);
    if (date) setView(date);
  }, [value]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function selectDate(date: Date | undefined) {
    if (date && minDate && toIso(date) < toIso(minDate)) return;
    setOpen(false);
    onChange(date ? toIso(date) : "");
  }

  const today = new Date();
  const displayLabel = formatDisplayDate(selectedDate);

  return (
    <div className="flex min-w-0 flex-col gap-1" ref={rootRef}>
      <label id={`${id}-label`} htmlFor={id} className={labelClassName}>
        {label}
      </label>
      <div className="relative w-full">
        <button
          id={id}
          type="button"
          className={triggerClassName}
          aria-labelledby={`${id}-label`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={`${id}-calendar`}
          onClick={() => setOpen((current) => !current)}
        >
          <span className={`truncate ${displayLabel ? "" : "text-[#6b645c]"}`}>{displayLabel || "Select date"}</span>
          <img src="/figma/dashboard/calendar.svg" alt="" width="16" height="16" className={iconClassName} />
        </button>
        {open ? (
          <div
            ref={(popover) => popover?.scrollIntoView({ block: "nearest" })}
            id={`${id}-calendar`}
            role="dialog"
            aria-label={`Choose ${label.toLowerCase()}`}
            className="absolute right-0 top-[calc(100%+8px)] z-80 box-border w-[min(250px,calc(100vw-32px))] scroll-mb-3 cursor-default rounded-2xl border border-solid border-white/10 bg-[#ffffff] p-3 text-[#1c1916] shadow-[0_24px_60px_rgba(28,25,22,0.18)]"
          >
            <DayPicker
              mode="single"
              required
              selected={selectedDate}
              onSelect={(date) => {
                selectDate(date);
              }}
              month={view}
              onMonthChange={setView}
              weekStartsOn={1}
              showOutsideDays
              fixedWeeks
              disabled={minDate ? { before: minDate } : undefined}
              classNames={calendarClassNames}
              aria-label={`${label} calendar`}
            />
            {minDate && quickDays?.length ? (
              <div className="mt-2 flex gap-1.5">
                {quickDays.map((days) => (
                  <button key={days} type="button" className={`${chip} flex-1`} onClick={() => selectDate(addDays(minDate, days))}>
                    +{days} days
                  </button>
                ))}
              </div>
            ) : null}
            <div className="mt-2 flex justify-between border-0 border-t border-solid border-white/10 pt-2">
              <button
                type="button"
                className={chip}
                disabled={Boolean(minDate && toIso(today) < toIso(minDate))}
                onClick={() => selectDate(today)}
              >
                Today
              </button>
              <button type="button" className={chip} onClick={() => selectDate(undefined)}>
                Clear
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
