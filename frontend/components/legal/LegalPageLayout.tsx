import type { PropsWithChildren } from "react";
import Link from "next/link";
import Navbar from "../landing/Navbar";
import Footer from "../landing/Footer";
import styles from "./LegalPageLayout.module.css";

interface LegalPageLayoutProps extends PropsWithChildren {
  title: string;
  subtitle: string;
  lastUpdated: string;
  activePath: "/privacy-policy" | "/terms" | "/cookie-policy";
}

const legalNav = [
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/cookie-policy", label: "Cookie Policy" },
] as const;

export default function LegalPageLayout({
  title,
  subtitle,
  lastUpdated,
  activePath,
  children,
}: LegalPageLayoutProps) {
  return (
    <div className="landing-frame" id="top">
      <Navbar />
      <main className={styles.legalShell}>
        <div className={styles.legalGlow} aria-hidden="true" />
        <div className={styles.legalInner}>
          <header className={styles.legalHero}>
            <span className={styles.legalBadge}>Legal &bull; Invoice XD</span>
            <h1 className={styles.legalTitle}>{title}</h1>
            <p className={styles.legalSubtitle}>{subtitle}</p>
            <p className={styles.legalMeta}>Last updated: {lastUpdated}</p>
            <nav className={styles.legalTabs} aria-label="Legal documents">
              {legalNav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`${styles.legalTab} ${
                    activePath === item.href ? styles.legalTabActive : ""
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </header>

          <article className={styles.legalCard}>{children}</article>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function LegalSection({
  title,
  children,
}: PropsWithChildren<{ title: string }>) {
  return (
    <section className={styles.legalSection}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
