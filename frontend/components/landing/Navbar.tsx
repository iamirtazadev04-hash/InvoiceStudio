"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { markSkipLoader } from "../ui/skipLoader";

const links = [
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Features", href: "/#features" },
  { label: "Templates", href: "/#template-gallery" },
  { label: "Why Us", href: "/#why-us" },
  { label: "FAQS", href: "/#faqs" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const [activeHref, setActiveHref] = useState("");

  // Highlight the link of the section currently in view (landing) or the current page (/templates).
  useEffect(() => {
    if (pathname === "/templates" || pathname.startsWith("/templates/")) {
      setActiveHref("/#template-gallery");
      return;
    }
    if (pathname !== "/") {
      setActiveHref("");
      return;
    }
    const sectionLinks = links.filter((l) => l.href.startsWith("/#"));
    const update = () => {
      let current = "";
      for (const l of sectionLinks) {
        const el = document.getElementById(l.href.slice(2));
        if (el && el.getBoundingClientRect().top <= 140) current = l.href;
      }
      setActiveHref(current);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [pathname]);

  return (
    <header className="landing-header">
      <nav className="landing-nav" aria-label="Main navigation">
        <Link className="nav-logo" href="/" aria-label="Invoice XD Home" onClick={markSkipLoader}
        >
          <img
            src="/logo.png"
            alt="Invoice XD Logo"
            width="46"
            height="46"
            style={{
              objectFit: "contain",
              filter:
                "brightness(0) saturate(100%) invert(8%) sepia(8%) saturate(585%) hue-rotate(349deg) brightness(95%) contrast(94%)",
            }}
          />
          <span className="nav-logo-text">Invoice XD</span>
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
            <Link
              href={link.href}
              key={link.label}
              className={activeHref === link.href ? "is-active" : undefined}
              aria-current={activeHref === link.href ? "page" : undefined}
              onClick={() => {
                markSkipLoader();
                setActiveHref(link.href);
                setMenuOpen(false);
              }}
            >
              {link.label}
            </Link>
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
          <a className="nav-cta button-arrow" href="/signup">
            <span>Get Started</span>
            <img src="/figma/arrow.svg" width="13" height="12" alt="" />
          </a>
        </div>
      </nav>
    </header>
  );
}
