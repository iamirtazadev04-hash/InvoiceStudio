import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "../../components/landing/Navbar";
import Footer from "../../components/landing/Footer";
import styles from "./about.module.css";

export const metadata: Metadata = {
  title: "About Us | Invoice XD",
  description:
    "Learn about Invoice XD — simple, accurate, and privacy-first invoicing built for freelancers, agencies, and growing teams.",
};

const pillars = [
  {
    title: "Fast by Default",
    description:
      "Create and export polished PDF invoices in seconds — with or without an account.",
  },
  {
    title: "Exact Math",
    description:
      "Server-verified totals, taxes, discounts, shipping, and deposits with zero rounding surprises.",
  },
  {
    title: "Built for Teams",
    description:
      "Manage clients, branding, templates, and workspace roles cleanly in one place.",
  },
];

export default function AboutPage() {
  return (
    <div className="landing-frame" id="top">
      <Navbar />
      <main className={styles.aboutShell}>
        <div className={styles.aboutGlow} aria-hidden="true" />
        <div className={styles.aboutInner}>
          <header className={styles.aboutHero}>
            <span className={styles.aboutBadge}>About &bull; Invoice XD</span>
            <h1 className={styles.aboutTitle}>
              Simple Invoicing. Smarter Sending.
            </h1>
            <p className={styles.aboutSubtitle}>
              Invoice XD is built for freelancers, studios, and businesses who
              want clean, accurate invoices without bloated accounting software.
            </p>
          </header>

          <article className={styles.aboutCard}>
            <section className={styles.aboutSection}>
              <h2>Our Mission</h2>
              <p>
                Getting paid should not require wrestling with spreadsheets or
                clunky billing dashboards. Invoice XD focuses on what matters
                most: crisp templates, live preview editing, accurate financial
                calculations, and effortless sharing via PDF, email, or link.
              </p>
            </section>

            <section className={styles.aboutSection}>
              <h2>Why Invoice XD</h2>
              <div className={styles.valuesGrid}>
                {pillars.map((item) => (
                  <div className={styles.valueCard} key={item.title}>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className={styles.aboutSection}>
              <h2>Security &amp; Privacy First</h2>
              <p>
                Every workspace is isolated at the database level, passwords are
                hashed with Argon2id, and SMTP credentials are encrypted with
                AES-256-GCM. Prefer not to sign up? You can still build and
                download invoices right in your browser.
              </p>
              <div className={styles.aboutActions}>
                <Link className={styles.primaryBtn} href="/create">
                  Create an Invoice
                </Link>
                <Link className={styles.secondaryBtn} href="/templates">
                  Browse Templates
                </Link>
              </div>
            </section>
          </article>
        </div>
      </main>
      <Footer />
    </div>
  );
}
