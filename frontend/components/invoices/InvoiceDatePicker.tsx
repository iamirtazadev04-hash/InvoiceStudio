"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { isValidIsoDate } from "../../lib/invoice/dateInput";
import styles from "./InvoiceDatePicker.module.css";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

interface InvoiceDatePickerProps {
  id: string;
  label: string;
  value: string;
  displayValue: string;
  minIso?: string;
  onChange: (iso: string) => void;
  triggerClassName: string;
  labelClassName: string;
  displayClassName: string;
  placeholderClassName: string;
  iconClassName: string;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function toIso(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function fromIso(value: string): Date | null {
  if (!isValidIsoDate(value)) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export default function InvoiceDatePicker({
  id,
  label,
  value,
  displayValue,
  minIso,
  onChange,
  triggerClassName,
  labelClassName,
  displayClassName,
  placeholderClassName,
  iconClassName,
}: InvoiceDatePickerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => {
    const base = fromIso(value) ?? new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  useEffect(() => {
    const parsed = fromIso(value);
    if (parsed) {
      setView(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    }
  }, [value]);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const year = view.getFullYear();
  const month = view.getMonth();
  const todayIso = toIso(new Date());

  const cells = useMemo(() => {
    const offset = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const count = Math.ceil((offset + daysInMonth) / 7) * 7;

    return Array.from({ length: count }, (_, index) => {
      const date = new Date(year, month, index - offset + 1);
      return {
        iso: toIso(date),
        day: date.getDate(),
        inMonth: date.getMonth() === month,
      };
    });
  }, [year, month]);

  function shiftMonth(delta: number) {
    setView(new Date(year, month + delta, 1));
  }

  function selectDay(iso: string) {
    setOpen(false);
    onChange(iso);
  }

  return (
    <div className={styles.fieldGroup} ref={rootRef}>
      <label id={`${id}-label`} className={labelClassName}>
        {label}
      </label>
      <div
        className={triggerClassName}
        role="button"
        tabIndex={0}
        aria-labelledby={`${id}-label`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setOpen((current) => !current);
          }
        }}
      >
        <span className={value ? displayClassName : placeholderClassName}>
          {displayValue}
        </span>
        <img src="/figma/dashboard/calendar.svg" alt="" width="16" height="16" className={iconClassName} />
        {open ? (
          <div className={styles.popover} role="dialog" aria-label={`Choose ${label.toLowerCase()}`} onClick={(event) => event.stopPropagation()}>
            <div className={styles.header}>
              <button type="button" className={styles.navButton} onClick={() => shiftMonth(-1)} aria-label="Previous month">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
              <span className={styles.monthLabel}>{MONTHS[month]} {year}</span>
              <button type="button" className={styles.navButton} onClick={() => shiftMonth(1)} aria-label="Next month">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>
            <div className={styles.weekdays}>
              {WEEKDAYS.map((weekday) => (
                <span key={weekday}>{weekday}</span>
              ))}
            </div>
            <div className={styles.grid}>
              {cells.map((cell) => {
                const disabled = Boolean(minIso && cell.iso < minIso);
                const classNames = [
                  styles.day,
                  cell.inMonth ? "" : styles.dayOutside,
                  cell.iso === todayIso ? styles.dayToday : "",
                  cell.iso === value ? styles.daySelected : "",
                ].filter(Boolean).join(" ");

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    className={classNames}
                    disabled={disabled}
                    aria-label={cell.iso}
                    aria-pressed={cell.iso === value}
                    onClick={() => selectDay(cell.iso)}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>
            <div className={styles.footer}>
              <button
                type="button"
                className={styles.textButton}
                disabled={Boolean(minIso && todayIso < minIso)}
                onClick={() => selectDay(todayIso)}
              >
                Today
              </button>
              <button type="button" className={styles.textButton} onClick={() => selectDay("")}>
                Clear
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
