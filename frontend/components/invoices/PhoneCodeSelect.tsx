"use client";

import { useEffect, useMemo, useRef, useState, type ComponentType, type KeyboardEvent, type SVGProps } from "react";
import * as Flags from "country-flag-icons/react/3x2";

export interface PhoneCountry {
  name: string;
  iso2: string;
  dialCode: string;
}

const FONT = "[font-family:var(--font-poppins),system-ui,sans-serif]";

const FLAGS = Flags as unknown as Record<string, ComponentType<SVGProps<SVGSVGElement>> | undefined>;

/** The country's flag (exact 3:2 SVG), or the ISO code in a small badge when there is none. */
function IsoBadge({ iso2 }: { iso2: string }) {
  const Flag = FLAGS[iso2.toUpperCase()];
  if (Flag) {
    return (
      <span className="flex h-[18px] w-[27px] flex-none overflow-hidden rounded-[3px] shadow-[0_0_0_1px_rgba(28,25,22,0.14)]">
        <Flag aria-hidden="true" focusable="false" className="block h-full w-full" preserveAspectRatio="xMidYMid slice" />
      </span>
    );
  }
  return (
    <span className="flex h-[18px] w-[27px] flex-none items-center justify-center rounded-[3px] border border-solid border-[#a8906b]/40 bg-[#efe7da] text-[10px] font-semibold tracking-wide text-[#8f7752]">
      {iso2}
    </span>
  );
}

export default function PhoneCodeSelect({
  countries,
  value,
  onSelect,
}: {
  countries: readonly PhoneCountry[];
  value: string;
  onSelect: (country: PhoneCountry) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const selected = countries.find((country) => country.iso2 === value);

  const results = useMemo(() => {
    const term = query.trim().toLowerCase().replace(/^\+/, "");
    if (!term) return countries;
    return countries.filter(
      (country) =>
        country.name.toLowerCase().includes(term) ||
        country.iso2.toLowerCase().includes(term) ||
        country.dialCode.slice(1).includes(term),
    );
  }, [countries, query]);

  function close() {
    setOpen(false);
    setQuery("");
    setActive(0);
  }

  function choose(country: PhoneCountry) {
    onSelect(country);
    close();
  }

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) close();
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function onKeyDown(event: KeyboardEvent) {
    if (!open) return;
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && results[active]) {
      event.preventDefault();
      choose(results[active]);
    }
  }

  return (
    <div ref={rootRef} className={`relative z-[2] w-[116px] flex-none ${FONT}`} onKeyDown={onKeyDown}>
      <button
        type="button"
        aria-label="Choose country calling code"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className={`flex h-full w-full cursor-pointer items-center gap-2 rounded-l-lg border-0 border-r border-solid border-white/10 bg-white/[0.03] px-3 text-[13px]! font-medium! text-[#1c1916] transition-colors hover:bg-white/[0.07] ${FONT}`}
      >
        {selected ? (
          <>
            <IsoBadge iso2={selected.iso2} />
            <span className="tabular-nums">{selected.dialCode}</span>
          </>
        ) : (
          <span className="text-[#6b645c]">Code</span>
        )}
        <svg
          className={`ml-auto flex-none text-[#6b645c] transition-transform ${open ? "rotate-180" : ""}`}
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div className="absolute left-0 top-[calc(100%+8px)] z-[160] box-border w-[min(340px,80vw)] overflow-hidden rounded-2xl border border-solid border-[#a8906b]/40 bg-[#faf7f2] shadow-[0_24px_48px_-16px_rgba(28,25,22,0.28),0_4px_12px_rgba(28,25,22,0.06)]">
          <div className="border-0 border-b border-solid border-white/10 p-2">
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              placeholder="Search country or code"
              aria-label="Search countries or calling codes"
              className={`box-border h-9 w-full rounded-[10px] border border-solid border-[#a8906b]/40 bg-white px-3 text-[13px] text-[#1c1916] outline-none placeholder:text-[#6b645c] focus:border-[#a8906b] ${FONT}`}
            />
          </div>
          <ul
            ref={listRef}
            role="listbox"
            aria-label="Country calling codes"
            className="m-0 max-h-[216px] list-none overflow-y-auto p-2 [scrollbar-color:#d7c5a7_transparent] [scrollbar-width:thin]"
          >
            {results.map((country, index) => (
              <li key={country.iso2} role="option" aria-selected={country.iso2 === value}>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => choose(country)}
                  onMouseEnter={() => setActive(index)}
                  className={`flex h-11 w-full cursor-pointer items-center gap-3 rounded-[10px] border-0 px-3 text-left text-[14px]! font-medium! ${FONT} ${
                    index === active ? "bg-[#f3ecdf]" : "bg-transparent"
                  } ${country.iso2 === value ? "bg-[#efe7da] font-semibold! text-[#1c1916]" : "text-[#1c1916]"}`}
                >
                  <IsoBadge iso2={country.iso2} />
                  <span className="min-w-0 flex-1 truncate">{country.name}</span>
                  <span className="flex-none tabular-nums text-[#6b645c]">{country.dialCode}</span>
                </button>
              </li>
            ))}
          </ul>
          {results.length === 0 ? (
            <p className="m-0 px-3 pb-3 text-center text-xs text-[#6b645c]">No country found</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
