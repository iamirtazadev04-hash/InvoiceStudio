"use client";

import { useEffect, useRef, useState } from "react";
import {
  distributePastedDate,
  isCompleteSegments,
  isValidIsoDate,
  isoToSegments,
  segmentsToIso,
  type DateSegments,
} from "../../lib/invoice/dateInput";
import styles from "./SegmentedDateInput.module.css";

type SegmentKey = keyof DateSegments;

const SEGMENTS: Array<{
  key: SegmentKey;
  placeholder: string;
  maxLength: number;
}> = [
  { key: "day", placeholder: "DD", maxLength: 2 },
  { key: "month", placeholder: "MM", maxLength: 2 },
  { key: "year", placeholder: "YYYY", maxLength: 4 },
];

interface SegmentedDateInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (iso: string) => void;
  error?: string;
  minIso?: string;
  calendarLabel?: string;
}

export default function SegmentedDateInput({
  id,
  label,
  value,
  onChange,
  error = "",
  minIso,
  calendarLabel,
}: SegmentedDateInputProps) {
  const [segments, setSegments] = useState<DateSegments>(() =>
    isoToSegments(value),
  );
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const nativeRef = useRef<HTMLInputElement>(null);
  const lastEmitted = useRef(value);

  useEffect(() => {
    if (value !== lastEmitted.current) {
      lastEmitted.current = value;
      setSegments(isoToSegments(value));
    }
  }, [value]);

  const iso = segmentsToIso(segments);
  const complete = isCompleteSegments(segments);
  const shownError = error || (complete && !iso ? "Invalid date" : "");

  function commit(nextIso: string) {
    lastEmitted.current = nextIso;
    onChange(nextIso);
  }

  function updateSegment(index: number, rawValue: string) {
    const config = SEGMENTS[index];
    const next = {
      ...segments,
      [config.key]: rawValue.replace(/\D/g, "").slice(0, config.maxLength),
    };

    setSegments(next);
    commit(segmentsToIso(next));

    if (next[config.key].length === config.maxLength && index < SEGMENTS.length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>, index: number) {
    const current = SEGMENTS[index];

    if (event.key === "Backspace" && !segments[current.key] && index > 0) {
      event.preventDefault();
      const previous = SEGMENTS[index - 1];
      const next = { ...segments, [previous.key]: "" };
      setSegments(next);
      commit(segmentsToIso(next));
      inputRefs.current[index - 1]?.focus();
      return;
    }

    if (event.key === "Delete") {
      event.preventDefault();
      const next = { ...segments, [current.key]: "" };
      setSegments(next);
      commit(segmentsToIso(next));
      return;
    }

    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      inputRefs.current[index - 1]?.focus();
      return;
    }

    if (event.key === "ArrowRight" && index < SEGMENTS.length - 1) {
      event.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = distributePastedDate(event.clipboardData.getData("text"));
    if (pasted.day || pasted.month || pasted.year) {
      event.preventDefault();
      setSegments(pasted);
      commit(segmentsToIso(pasted));
      inputRefs.current[2]?.focus();
    }
  }

  function handleNativeChange(event: React.ChangeEvent<HTMLInputElement>) {
    const nextIso = event.target.value;
    if (!nextIso || !isValidIsoDate(nextIso)) {
      return;
    }

    setSegments(isoToSegments(nextIso));
    commit(nextIso);
  }

  function openNativePicker() {
    try {
      nativeRef.current?.showPicker?.();
    } catch {}
  }

  return (
    <div className={styles.fieldGroup}>
      <span className={styles.fieldLabel} id={`${id}-label`}>
        {label}
      </span>
      <div
        className={`${styles.inputShell} ${shownError ? styles.inputShellInvalid : ""}`}
        role="group"
        aria-labelledby={`${id}-label`}
        aria-describedby={shownError ? `${id}-error` : undefined}
      >
        {SEGMENTS.map((segment, index) => (
          <span key={segment.key} className={styles.segmentSlot}>
            <input
              ref={(node) => {
                inputRefs.current[index] = node;
              }}
              id={index === 0 ? id : `${id}-${segment.key}`}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              className={styles.segmentInput}
              placeholder={segment.placeholder}
              maxLength={segment.maxLength}
              value={segments[segment.key]}
              aria-label={`${label} ${segment.key}`}
              aria-invalid={Boolean(shownError)}
              onChange={(event) => updateSegment(index, event.target.value)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              onPaste={handlePaste}
            />
            {index < SEGMENTS.length - 1 ? (
              <span className={styles.separator} aria-hidden="true">
                /
              </span>
            ) : null}
          </span>
        ))}
        <button
          type="button"
          className={styles.calendarButton}
          onClick={openNativePicker}
          aria-label={calendarLabel ?? `Choose ${label.toLowerCase()}`}
        >
          <img src="/figma/dashboard/calendar.svg" alt="" width="16" height="16" />
        </button>
        <input
          ref={nativeRef}
          type="date"
          className={styles.hiddenNativeDate}
          value={iso}
          min={minIso}
          tabIndex={-1}
          aria-hidden="true"
          onChange={handleNativeChange}
        />
      </div>
      {shownError ? (
        <span className={styles.fieldError} id={`${id}-error`} role="alert">
          {shownError}
        </span>
      ) : null}
    </div>
  );
}
