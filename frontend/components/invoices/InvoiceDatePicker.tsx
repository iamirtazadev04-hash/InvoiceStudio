"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { DayPicker } from "react-day-picker";
import dayPickerStyles from "react-day-picker/style.module.css";
import { isValidIsoDate } from "../../lib/invoice/dateInput";
import styles from "./InvoiceDatePicker.module.css";

interface InvoiceDatePickerProps {
  id: string;
  label: string;
  value: string;
  minIso?: string;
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

function formatDisplayDate(date: Date | undefined): string {
  if (!date) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

const calendarClassNames = {
  ...dayPickerStyles,
  root: `${dayPickerStyles.root} ${styles.calendar}`,
  month_caption: `${dayPickerStyles.month_caption} ${styles.calendarCaption}`,
  caption_label: `${dayPickerStyles.caption_label} ${styles.calendarMonth}`,
  nav: `${dayPickerStyles.nav} ${styles.calendarNav}`,
  button_previous: `${dayPickerStyles.button_previous} ${styles.calendarNavButton}`,
  button_next: `${dayPickerStyles.button_next} ${styles.calendarNavButton}`,
  weekday: `${dayPickerStyles.weekday} ${styles.calendarWeekday}`,
  day: `${dayPickerStyles.day} ${styles.calendarDay}`,
  day_button: `${dayPickerStyles.day_button} ${styles.calendarDayButton}`,
  selected: `${dayPickerStyles.selected} ${styles.calendarSelected}`,
  today: `${dayPickerStyles.today} ${styles.calendarToday}`,
  outside: `${dayPickerStyles.outside} ${styles.calendarOutside}`,
  disabled: `${dayPickerStyles.disabled} ${styles.calendarDisabled}`,
};

const calendarStyle = {
  "--rdp-accent-color": "var(--dash-gold)",
  "--rdp-accent-background-color": "rgba(214, 197, 167, 0.12)",
  "--rdp-day-width": "32px",
  "--rdp-day-height": "32px",
  "--rdp-day_button-width": "32px",
  "--rdp-day_button-height": "32px",
  "--rdp-day_button-border-radius": "8px",
  "--rdp-day_button-border": "2px solid transparent",
  "--rdp-selected-border": "2px solid transparent",
  "--rdp-nav_button-width": "28px",
  "--rdp-nav_button-height": "28px",
  "--rdp-nav-height": "34px",
} as CSSProperties;

export default function InvoiceDatePicker({
  id,
  label,
  value,
  minIso,
  onChange,
  triggerClassName,
  labelClassName,
  iconClassName,
}: InvoiceDatePickerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const selectedDate = fromIso(value);
  const minDate = fromIso(minIso ?? "");
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => {
    const initialDate = selectedDate ?? new Date();
    return new Date(initialDate.getFullYear(), initialDate.getMonth(), 1);
  });

  useEffect(() => {
    const date = fromIso(value);
    if (date) setView(new Date(date.getFullYear(), date.getMonth(), 1));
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
  const todayIso = toIso(today);
  const displayLabel = formatDisplayDate(selectedDate);

  return (
    <div className={styles.fieldGroup} ref={rootRef}>
      <label id={`${id}-label`} htmlFor={id} className={labelClassName}>
        {label}
      </label>
      <div className={styles.pickerAnchor}>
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
          <span className={displayLabel ? styles.dateValue : styles.datePlaceholder}>
            {displayLabel || "Select date"}
          </span>
          <img src="/figma/dashboard/calendar.svg" alt="" width="16" height="16" className={iconClassName} />
        </button>
        {open ? (
          <div className={styles.popover} id={`${id}-calendar`} role="dialog" aria-label={`Choose ${label.toLowerCase()}`}>
            <DayPicker
              mode="single"
              selected={selectedDate}
              onSelect={(date) => {
                if (date) selectDate(date);
              }}
              month={view}
              onMonthChange={setView}
              weekStartsOn={1}
              showOutsideDays
              fixedWeeks
              disabled={minDate ? { before: minDate } : undefined}
              classNames={calendarClassNames}
              style={calendarStyle}
              aria-label={`${label} calendar`}
            />
            <div className={styles.footer}>
              <button
                type="button"
                className={styles.textButton}
                disabled={Boolean(minDate && todayIso < toIso(minDate))}
                onClick={() => selectDate(today)}
              >
                Today
              </button>
              <button type="button" className={styles.textButton} onClick={() => selectDate(undefined)}>
                Clear
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
