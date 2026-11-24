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
        <a className="nav-logo" href="#top" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <img
            src="/logo.png"
            alt="Invoice XD Logo"
            width="28"
            height="28"
            style={{ objectFit: "contain", flexShrink: 0 }}
          />
          <span>Invoice XD</span>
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
