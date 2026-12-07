import type { PropsWithChildren, ReactNode } from "react";
import BrandLogo from "../ui/BrandLogo";
import AuthHighlight from "./AuthHighlight";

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
  const hasIntro = Boolean(title || description);

  return (
    <main className={`auth-page auth-page--${variant}`}>
      <section
        className="auth-panel"
        aria-labelledby={hasIntro ? "auth-title" : undefined}
      >
        <div className="auth-content">
          <BrandLogo href="/" className="auth-brand" />
          {hasIntro && (
            <div className="auth-intro">
              {title && <h1 id="auth-title">{title}</h1>}
              {description && (
                <p className="auth-description">{description}</p>
              )}
            </div>
          )}
          {children}
        </div>
      </section>

      <aside className="auth-showcase" aria-label="Customer testimonial">
        <AuthHighlight />
      </aside>
    </main>
  );
}
