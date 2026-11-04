import type { PropsWithChildren, ReactNode } from "react";

type AuthShellProps = PropsWithChildren<{
  variant: "login" | "signup" | "reset" | "verify";
  title: ReactNode;
  description: string;
}>;

export default function AuthShell({
  variant,
  title,
  description,
  children,
}: AuthShellProps) {
  return (
    <main className={`auth-page auth-page--${variant}`}>
      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="auth-content">
          <div className="auth-intro">
            <h1 id="auth-title">{title}</h1>
            <p className="auth-description">{description}</p>
          </div>
          {children}
        </div>
      </section>

      <aside className="auth-showcase" aria-label="Invoice Studio">
        <div className="auth-showcase-art" aria-hidden="true">
          <span className="auth-art-glow auth-art-glow--top" />
          <span className="auth-art-glow auth-art-glow--bottom" />
          <span className="auth-art-rings" />
        </div>
        <div className="auth-testimonial">
          <h2>Create, Manage, and Send Invoices with Ease.</h2>
          <p>
            Invoice generator makes billing feel effortless. Creating
            professional invoices and sharing them with clients has never been
            this simple.
          </p>
          <div className="auth-testimonial-author">
            <span className="auth-avatar" aria-hidden="true">
              IA
            </span>
            <span>
              <strong>Imam Athaya</strong>
              <small>Head of Design, Mokanata Studio</small>
            </span>
          </div>
        </div>
      </aside>
    </main>
  );
}
