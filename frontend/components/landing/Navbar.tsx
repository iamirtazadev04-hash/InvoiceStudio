"use client";

import { useState } from "react";

const links = [
  { label: "About Us", href: "#about" },
  { label: "Features", href: "#features" },
  { label: "Templates", href: "#templates" },
  { label: "Why Us", href: "#why-us" },
  { label: "FAQS", href: "#faqs" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="landing-header">
      <nav className="landing-nav" aria-label="Main navigation">
        <a className="nav-logo" href="#top">
          <svg
            width="26"
            height="26"
            viewBox="0 0 28 28"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{ flexShrink: 0 }}
            aria-hidden="true"
          >
            <rect
              width="28"
              height="28"
              rx="7"
              fill="linear-gradient(135deg, #2c251d 0%, #171512 100%)"
              stroke="#c4a572"
              strokeWidth="1.2"
              strokeOpacity="0.5"
            />
            <path
              d="M8 8.5h12M8 13.5h7.5M8 18.5h12"
              stroke="#f0e2cd"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <circle cx="18.5" cy="13.5" r="1.5" fill="#d4af37" />
          </svg>
          <span>Invoice Studio</span>
        </a>
        <button
          className="nav-toggle"
          type="button"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
        </button>
        <div className={`nav-links${menuOpen ? " is-open" : ""}`}>
          {links.map((link) => (
            <a href={link.href} key={link.label} onClick={() => setMenuOpen(false)}>
              {link.label}
            </a>
          ))}
          <div className="nav-mobile-actions">
            <a href="/login" onClick={() => setMenuOpen(false)}>
              Log In
            </a>
            <a
              className="nav-mobile-cta"
              href="/signup"
              onClick={() => setMenuOpen(false)}
            >
              Get Started
            </a>
          </div>
        </div>
        <div className="nav-actions">
          <a className="nav-login" href="/login">
            Log In
          </a>
          <a className="nav-cta" href="/signup">
            <span>Get Started</span>
            <img src="/figma/arrow.svg" width="13" height="12" alt="" />
          </a>
        </div>
      </nav>
    </header>
  );
}
