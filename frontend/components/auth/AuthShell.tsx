import type { PropsWithChildren } from "react";
import Link from "next/link";
import styles from "./Auth.module.css";

const HELP_EMAIL =
  (process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "").trim() || "iamirtazadev04@gmail.com";

/** Frame of every auth page: brand bar and corner shapes around centred content. */
export default function AuthShell({ children }: PropsWithChildren) {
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

      <section className={styles.content} aria-labelledby="auth-title">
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
