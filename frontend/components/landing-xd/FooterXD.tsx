"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const COLUMNS = [
  {
    title: "Company",
    links: [
      ["Home", "/"],
      ["About us", "/about"],
      ["Listing", "/templates"],
      ["Agents", "/about"],
    ],
  },
  {
    title: "Support",
    links: [
      ["Contact us", "/about"],
      ["Help", "/help"],
    ],
  },
];

const SOCIAL = [
  ["X (Twitter)", "https://x.com/", "twitter"],
  ["Facebook", "https://facebook.com/", "facebook"],
  ["Instagram", "https://instagram.com/", "instagram"],
  ["LinkedIn", "https://linkedin.com/", "linkedin"],
];

const HEADING = "mb-4! text-[14px] font-semibold tracking-[.08em] text-(--cream) uppercase";

export default function FooterXD() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  // same behaviour as the old landing footer: a valid address carries on to signup
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError("Enter a valid email address.");
      return;
    }
    router.push(`/signup?email=${encodeURIComponent(value)}`);
  }

  return (
    <footer className="col-[1/-1] grid grid-cols-[minmax(0,2.4fr)_repeat(3,minmax(0,1fr))] gap-8 border-t border-white/14 pt-10 pb-6 text-[#cfc4b4] max-[819.98px]:mt-10 max-[819.98px]:grid-cols-2 max-[819.98px]:px-1.5">
      <div className="max-[819.98px]:col-span-2">
        <p className="flex items-center gap-2.5 font-(family-name:--display) text-[30px] leading-tight text-(--cream)">
          <i aria-hidden="true" className="xd-mark block h-[25px] w-[36px] shrink-0 bg-current" />
          <span>Invoice XD</span>
        </p>
        <p className="mt-4! text-[14.5px] leading-relaxed">
          Simple invoicing. Smarter sending.
          <br />
          Create polished, accurate invoices in seconds and
          <br className="max-[819.98px]:hidden" /> send them wherever your clients are.
        </p>
        <form onSubmit={submit} noValidate aria-label="Email signup" className="mt-6! max-w-[320px]">
          <div className="flex items-center gap-3 border-b border-white/80 pb-[11px] text-white focus-within:border-white">
            <span aria-hidden="true" className="h-4 w-4 shrink-0 bg-current" style={{ mask: "url(/figma/footer-email.svg) center / contain no-repeat" }} />
            <input
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError("");
              }}
              placeholder="Enter your email"
              aria-label="Email address for product updates"
              aria-invalid={Boolean(error)}
              className="min-w-0 flex-1 border-0! bg-transparent p-0! text-[16px] text-white outline-none placeholder:text-white"
            />
            <button
              type="submit"
              aria-label="Continue to signup"
              className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full bg-white text-(--ink)! [transition:transform_.25s_var(--ease)] hover:[transform:translateX(3px)]"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none">
                <path d="M4 12h16m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2! text-[13px] text-[#f4a26c]">
              {error}
            </p>
          )}
        </form>
      </div>

      {COLUMNS.map((column) => (
        <nav key={column.title} aria-label={column.title}>
          <h2 className={HEADING}>{column.title}</h2>
          <ul className="m-0! flex list-none flex-col gap-2 p-0! text-[14.5px]">
            {column.links.map(([label, href]) => (
              <li key={label}>
                <Link href={href} className="hover:text-white! hover:underline">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ))}

      <div>
        <h2 className={HEADING}>Social</h2>
        <div className="flex gap-3.5">
          {SOCIAL.map(([label, href, icon]) => (
            <a key={icon} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="text-(--cream)! hover:opacity-70">
              <span aria-hidden="true" className="block h-[18px] w-[18px] bg-current" style={{ mask: `url(/figma/footer-${icon}.svg) center / contain no-repeat` }} />
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
