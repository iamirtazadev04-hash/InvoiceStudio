"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

export interface PhoneCountry {
  name: string;
  iso2: string;
  dialCode: string;
}

const FONT = "[font-family:var(--font-inter),system-ui,sans-serif]";

function IsoBadge({ iso2 }: { iso2: string }) {
  return (
    <span className="flex h-5 w-7 flex-none items-center justify-center rounded border border-solid border-white/10 bg-white/5 text-[10px] font-semibold tracking-wide text-[#d7c5a7]">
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
        className={`flex h-full w-full cursor-pointer items-center gap-2 rounded-l-lg border-0 border-r border-solid border-white/10 bg-white/[0.03] px-3 text-[13px]! font-medium! text-[#f2ede4] transition-colors hover:bg-white/[0.07] ${FONT}`}
      >
        {selected ? (
          <>
            <IsoBadge iso2={selected.iso2} />
            <span className="tabular-nums">{selected.dialCode}</span>
          </>
        ) : (
          <span className="text-[#787168]">Code</span>
        )}
        <svg
          className={`ml-auto flex-none text-[#787168] transition-transform ${open ? "rotate-180" : ""}`}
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
        <div className="absolute left-0 top-[calc(100%+8px)] z-[160] box-border w-[min(340px,80vw)] overflow-hidden rounded-xl border border-solid border-white/10 bg-[#1b1a18] shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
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
              className={`box-border h-9 w-full rounded-lg border border-solid border-white/10 bg-[#121110] px-3 text-[13px] text-[#f2ede4] outline-none placeholder:text-[#787168] focus:border-[#d7c5a7] ${FONT}`}
            />
          </div>
          <ul
            ref={listRef}
            role="listbox"
            aria-label="Country calling codes"
            className="m-0 max-h-[216px] list-none overflow-y-auto p-1.5 [scrollbar-color:#625746_transparent] [scrollbar-width:thin]"
          >
            {results.map((country, index) => (
              <li key={country.iso2} role="option" aria-selected={country.iso2 === value}>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => choose(country)}
                  onMouseEnter={() => setActive(index)}
                  className={`flex h-10 w-full cursor-pointer items-center gap-3 rounded-lg border-0 px-2.5 text-left text-[13px]! ${FONT} ${
                    index === active ? "bg-white/[0.08]" : "bg-transparent"
                  } ${country.iso2 === value ? "text-[#d7c5a7]" : "text-[#e8e2d8]"}`}
                >
                  <IsoBadge iso2={country.iso2} />
                  <span className="min-w-0 flex-1 truncate">{country.name}</span>
                  <span className="flex-none tabular-nums text-[#8f877c]">{country.dialCode}</span>
                </button>
              </li>
            ))}
          </ul>
          {results.length === 0 ? (
            <p className="m-0 px-3 pb-3 text-center text-xs text-[#787168]">No country found</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
