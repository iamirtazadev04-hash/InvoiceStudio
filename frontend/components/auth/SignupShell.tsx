import type { ReactNode } from "react";
import Link from "next/link";
import styles from "./SignupPage.module.css";

const HELP_EMAIL =
  (process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "").trim() || "iamirtazadev04@gmail.com";

/** Page frame of /signup: brand bar, heading and decorative shapes around the form. */
export default function SignupShell({ children }: { children: ReactNode }) {
  return (
    <main className={styles.page}>
      <CornerShapes className={styles.topShapes} base="#b2bbf7" soft="#e6e9fb" accent="#72c9ba" />
      <CornerShapes className={styles.bottomShapes} base="#f0b7c2" soft="#fae3e7" accent="#c7de70" />

      <header className={styles.header}>
        <Link href="/" className={styles.brand} aria-label="Invoice XD Home">
          <img src="/logo.png" alt="" />
          <span>Invoice XD</span>
        </Link>
        <a className={styles.help} href={`mailto:${HELP_EMAIL}`}>
          Need help?
          <span aria-hidden="true">?</span>
        </a>
      </header>

      <section className={styles.content} aria-labelledby="signup-title">
        <h1 id="signup-title" className={styles.title}>
          Create your account
        </h1>
        <p className={styles.subtitle}>Create and send professional invoices.</p>
        {children}
      </section>
    </main>
  );
}

/** Three overlapping circles in the bottom-left corner; the top-right copy is the same drawing turned 180deg. */
function CornerShapes({ className, base, soft, accent }: Record<"className" | "base" | "soft" | "accent", string>) {
  return (
    <svg className={className} viewBox="0 0 400 420" aria-hidden="true">
      <circle cx="110" cy="340" r="240" fill={base} />
      <circle cx="30" cy="170" r="170" fill={soft} fillOpacity="0.75" />
      <circle cx="290" cy="380" r="85" fill={accent} />
    </svg>
  );
}
