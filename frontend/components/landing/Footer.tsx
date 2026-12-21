"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { revealVariants } from "../../animations/variants/landing";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

export default function Footer() {
  const router = useRouter();
  const reduceMotion = useReducedMotionPreference();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError("Enter a valid email address.");
      return;
    }
    setError("");
    router.push(`/signup?email=${encodeURIComponent(value)}`);
  }

  return (
    <motion.footer
      className="landing-footer"
      id="about"
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.15 }}
      variants={revealVariants}
    >
      <img
        className="footer-divider"
        src="/figma/footer-divider.svg"
        width="1200"
        height="1"
        alt=""
      />
      <div className="footer-brand">
        <a className="footer-logo" href="/" aria-label="Invoice XD Home">
          <img
            src="/logo.png"
            alt="Invoice XD Logo"
            width="42"
            height="42"
            style={{
              objectFit: "contain",
              flexShrink: 0,
              filter:
                "brightness(0) saturate(100%) invert(8%) sepia(8%) saturate(585%) hue-rotate(349deg) brightness(95%) contrast(94%)",
            }}
          />
          <span className="nav-logo-text">Invoice XD</span>
        </a>
        <p className="footer-description">
          Simple invoicing. Smarter sending.
          <br />
          Create polished, accurate invoices in seconds and send them wherever
          your clients are.
        </p>
        <form
          className="footer-newsletter"
          role="group"
          aria-label="Email signup"
          onSubmit={handleSubmit}
          noValidate
        >
          <img
            className="footer-email-icon"
            src="/figma/footer-email.svg"
            width="18"
            height="18"
            alt=""
          />
          <input
            id="footer-email"
            type="email"
            aria-label="Email address for product updates"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "footer-email-error" : undefined}
            placeholder="Enter your email address"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) setError("");
            }}
          />
          <button
            className="button-arrow"
            type="submit"
            aria-label="Continue to signup"
          >
            <span className="footer-arrow-icon">
              <img src="/figma/arrow-button.svg" width="18" height="18" alt="" />
            </span>
          </button>
          {error && (
            <p className="footer-email-error" id="footer-email-error" role="alert">
              {error}
            </p>
          )}
        </form>
      </div>
      <nav className="footer-links" aria-label="Footer navigation">
        <div className="footer-link-group">
          <h2>COMPANY</h2>
          <ul>
            <li><a href="/">Home</a></li>
            <li><a href="/about">About us</a></li>
            <li><a href="/#features">Features</a></li>
            <li><a href="/templates">Templates</a></li>
          </ul>
        </div>
        <div className="footer-link-group">
          <h2>SUPPORT</h2>
          <ul>
            <li><a href="/#faqs">FAQ</a></li>
            <li><a href="/login">Create an invoice</a></li>
            <li><a href="/privacy-policy">Privacy Policy</a></li>
            <li><a href="/terms">Terms of Service</a></li>
            <li><a href="/cookie-policy">Cookie Policy</a></li>
          </ul>
        </div>
        <div className="footer-link-group footer-social-group">
          <h2>SOCIAL</h2>
          <div className="footer-social-links" aria-label="Social media">
            <a
              className="footer-social-link is-x"
              href="https://x.com/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="X (Twitter)"
            >
              <span className="footer-social-icon" aria-hidden="true" />
            </a>
            <a
              className="footer-social-link is-facebook"
              href="https://facebook.com/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
            >
              <span className="footer-social-icon" aria-hidden="true" />
            </a>
            <a
              className="footer-social-link is-instagram"
              href="https://instagram.com/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
            >
              <span className="footer-social-icon" aria-hidden="true" />
            </a>
            <a
              className="footer-social-link is-linkedin"
              href="https://linkedin.com/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
            >
              <span className="footer-social-icon" aria-hidden="true" />
            </a>
          </div>
        </div>
      </nav>
    </motion.footer>
  );
}
