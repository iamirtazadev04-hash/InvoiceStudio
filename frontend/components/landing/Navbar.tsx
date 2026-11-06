"use client";

import { useState } from "react";
import Link from "next/link";

const links = [
  { label: "Features", href: "#features" },
  { label: "Live preview", href: "#live-demo" },
  { label: "FAQ", href: "#faqs" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="landing-header">
      <nav className="landing-nav" aria-label="Main navigation">
        <Link className="nav-logo" href="/" aria-label="Invoice Studio home">
          <span className="nav-logo-mark" aria-hidden="true">N</span>
          <span>INVOICE STUDIO</span>
        </Link>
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
            <Link href="/login" onClick={() => setMenuOpen(false)}>
              Sign in
            </Link>
            <Link
              className="nav-mobile-cta"
              href="/create"
              onClick={() => setMenuOpen(false)}
            >
              Create Invoice Free
            </Link>
          </div>
        </div>
        <div className="nav-actions">
          <Link className="nav-login" href="/login">Sign in</Link>
          <Link className="nav-cta" href="/create">
            <span>Create Invoice Free</span>
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </nav>
    </header>
  );
}
