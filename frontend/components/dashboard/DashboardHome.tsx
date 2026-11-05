"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  getAuthenticatedUser,
  logoutAuthUser,
  restoreAuthSession,
} from "../../lib/auth/auth-api";
import { listInvoices, type InvoiceSummary } from "../../lib/api/invoices";

const navigation = [
  { label: "Overview", href: "/dashboard", icon: "overview" },
  { label: "Invoices", href: "/dashboard#invoice-list", icon: "invoice" },
  { label: "Create Invoice", href: "/dashboard#invoice-list", icon: "create" },
  { label: "Clients", href: "/dashboard#clients", icon: "clients" },
  { label: "Templates", href: "/dashboard#templates", icon: "templates" },
];

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function amount(value: string | number, currency: string): string {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return "—";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(parsed);
  } catch {
    return `${currency} ${parsed.toFixed(2)}`;
  }
}

function date(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

function DashboardIcon({ name }: { name: string }) {
  const shared = {
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.7,
    viewBox: "0 0 24 24",
    "aria-hidden": true as const,
  };

  switch (name) {
    case "overview":
      return (
        <svg {...shared}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1" />
        </svg>
      );
    case "invoice":
      return (
        <svg {...shared}>
          <path d="M7 3.75h7l4 4v12.5H7a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z" />
          <path d="M14 3.75v4h4M8.5 12h7M8.5 15.5h7" />
        </svg>
      );
    case "create":
      return (
        <svg {...shared}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case "clients":
      return (
        <svg {...shared}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3.5 19v-1a5.5 5.5 0 0 1 11 0v1M16 5.5a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 3.5 4.8V19" />
        </svg>
      );
    case "templates":
      return (
        <svg {...shared}>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M8 8h8M8 12h8M8 16h4" />
        </svg>
      );
    case "settings":
      return (
        <svg {...shared}>
          <circle cx="12" cy="12" r="3" />
          <path d="m19.4 15 .1.1a1.8 1.8 0 0 1-2.5 2.5L16.9 17a1.8 1.8 0 0 0-3.1 1.3v.2a1.8 1.8 0 0 1-3.6 0v-.2A1.8 1.8 0 0 0 7.1 17l-.1.1a1.8 1.8 0 1 1-2.5-2.5l.1-.1a1.8 1.8 0 0 0-1.3-3.1H3.2a1.8 1.8 0 0 1 0-3.6h.2A1.8 1.8 0 0 0 4.7 5.2l-.1-.1a1.8 1.8 0 1 1 2.5-2.5l.1.1a1.8 1.8 0 0 0 3.1-1.3v-.2a1.8 1.8 0 0 1 3.6 0v.2A1.8 1.8 0 0 0 17 2.7l.1-.1a1.8 1.8 0 1 1 2.5 2.5l-.1.1a1.8 1.8 0 0 0 1.3 3.1h.2a1.8 1.8 0 0 1 0 3.6h-.2a1.8 1.8 0 0 0-1.4 3.1Z" />
        </svg>
      );
    case "help":
      return (
        <svg {...shared}>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.6 9a2.5 2.5 0 1 1 4.3 1.8c-1.1 1.1-1.9 1.4-1.9 3M12 17.5h.01" />
        </svg>
      );
    case "search":
      return (
        <svg {...shared}>
          <circle cx="10.8" cy="10.8" r="6.8" />
          <path d="m16 16 4 4" />
        </svg>
      );
    case "bell":
      return (
        <svg {...shared}>
          <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" />
        </svg>
      );
    default:
      return null;
  }
}

function statusLabel(status: InvoiceSummary["status"]): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export default function DashboardHome() {
  const router = useRouter();
  const user = getAuthenticatedUser();
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    restoreAuthSession()
      .then((session) => {
        if (!session) {
          router.replace("/login");
          return;
        }
        return listInvoices(controller.signal).then(setInvoices);
      })
      .catch((loadError: unknown) => {
        if (loadError instanceof DOMException && loadError.name === "AbortError") {
          return;
        }
        setError(
          loadError instanceof Error
            ? loadError.message
            : "We could not load your invoices. Please try again.",
        );
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [router]);

  const metrics = useMemo(
    () => [
      {
        label: "Total invoices",
        value: invoices.length,
        detail: "Across your workspace",
        icon: "invoice",
      },
      {
        label: "Awaiting payment",
        value: invoices.filter((invoice) =>
          ["SENT", "VIEWED", "OVERDUE"].includes(invoice.status),
        ).length,
        detail: "Sent to your clients",
        icon: "create",
      },
      {
        label: "Paid invoices",
        value: invoices.filter((invoice) => invoice.status === "PAID").length,
        detail: "Successfully completed",
        icon: "templates",
      },
    ],
    [invoices],
  );

  async function signOut() {
    await logoutAuthUser();
    router.replace("/login");
  }

  return (
    <div className="dashboard-page">
      <aside className="dashboard-sidebar">
        <Link className="dashboard-brand" href="/" aria-label="Invoice Studio home">
          <span className="dashboard-brand-mark">N</span>
          <span>INVOICE STUDIO</span>
        </Link>

        <div className="dashboard-workspace">
          <span className="dashboard-workspace-avatar">TN</span>
          <span className="dashboard-workspace-copy">
            <small>Workspace</small>
            <strong>The Nevon</strong>
          </span>
          <span className="dashboard-chevron" aria-hidden="true">⌄</span>
        </div>

        <nav className="dashboard-navigation" aria-label="Workspace">
          <p>Workspace</p>
          {navigation.map((item, index) => (
            <Link
              className={`dashboard-nav-link${index === 0 ? " is-active" : ""}`}
              href={item.href}
              key={item.label}
            >
              <DashboardIcon name={item.icon} />
              <span>{item.label}</span>
              {item.label === "Invoices" && (
                <span className="dashboard-nav-count">{invoices.length}</span>
              )}
            </Link>
          ))}
          <p className="dashboard-nav-heading">Preferences</p>
          <Link className="dashboard-nav-link" href="/dashboard#settings">
            <DashboardIcon name="settings" />
            <span>Settings</span>
          </Link>
        </nav>

        <div className="dashboard-sidebar-bottom">
          <div className="dashboard-help-card">
            <span className="dashboard-help-icon" aria-hidden="true" />
            <strong>Make invoicing effortless.</strong>
            <span>Need a hand getting started? Explore the quick guide to Invoice Studio.</span>
            <Link href="/dashboard#help">Explore Now <span aria-hidden="true">→</span></Link>
          </div>
          <div className="dashboard-sidebar-profile">
            <span className="dashboard-user-avatar">{initials(user?.fullName ?? "John Jackson")}</span>
            <span>
              <strong>{user?.fullName ?? "John Jackson"}</strong>
              <small>Workspace Admin</small>
            </span>
            <button type="button" aria-label="Sign out" onClick={signOut}>
              <span aria-hidden="true">···</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="dashboard-main-column">
        <header className="dashboard-topbar">
          <label className="dashboard-search">
            <DashboardIcon name="search" />
            <input aria-label="Search invoices" placeholder="Search anything..." />
            <kbd>⌘ K</kbd>
          </label>
          <div className="dashboard-topbar-actions">
            <button
              className="dashboard-mobile-menu-button"
              type="button"
              aria-label={
                mobileNavigationOpen
                  ? "Close workspace navigation"
                  : "Open workspace navigation"
              }
              aria-expanded={mobileNavigationOpen}
              aria-controls="dashboard-mobile-navigation"
              onClick={() => setMobileNavigationOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>
            <button className="dashboard-icon-button" type="button" aria-label="Notifications">
              <DashboardIcon name="bell" />
              <span />
            </button>
            <button className="dashboard-topbar-profile" type="button" onClick={signOut}>
              <span className="dashboard-user-avatar">{initials(user?.fullName ?? "John Doe")}</span>
              <strong>{user?.fullName ?? "John Doe"}</strong>
              <span className="dashboard-chevron" aria-hidden="true">⌄</span>
            </button>
          </div>
        </header>

        {mobileNavigationOpen && (
          <nav
            className="dashboard-mobile-navigation"
            id="dashboard-mobile-navigation"
            aria-label="Workspace"
          >
            {navigation.map((item) => (
              <Link
                href={item.href}
                key={item.label}
                onClick={() => setMobileNavigationOpen(false)}
              >
                <DashboardIcon name={item.icon} />
                <span>{item.label}</span>
              </Link>
            ))}
            <Link
              href="/dashboard#settings"
              onClick={() => setMobileNavigationOpen(false)}
            >
              <DashboardIcon name="settings" />
              <span>Settings</span>
            </Link>
            <button type="button" onClick={signOut}>
              <span className="dashboard-mobile-signout-icon" aria-hidden="true">
                ↪
              </span>
              <span>Sign out</span>
            </button>
          </nav>
        )}

        <main className="dashboard-content">
          <section className="dashboard-welcome">
            <div>
              <p className="dashboard-eyebrow">THE NEVON WORKSPACE</p>
              <h1>Welcome to The Nevon!</h1>
              <p>Let’s create and manage your professional invoices in one place.</p>
            </div>
            <Link className="dashboard-primary-button" href="/dashboard#invoice-list">
              <DashboardIcon name="create" />
              Create New Invoice
            </Link>
          </section>

          <section className="dashboard-overview" aria-labelledby="dashboard-overview-title">
            <div className="dashboard-section-heading">
              <div>
                <h2 id="dashboard-overview-title">Quick Overview</h2>
                <p>A clear snapshot of your billing workspace.</p>
              </div>
              <span className="dashboard-period">All time <span aria-hidden="true">⌄</span></span>
            </div>

            <div className="dashboard-metrics">
              {metrics.map((metric, index) => (
                <article className="dashboard-metric-card" key={metric.label}>
                  <span className={`dashboard-metric-icon dashboard-metric-icon--${index}`}>
                    <DashboardIcon name={metric.icon} />
                  </span>
                  <span className="dashboard-metric-copy">
                    <span>{metric.label}</span>
                    <strong>{loading ? "—" : metric.value}</strong>
                    <small>{metric.detail}</small>
                  </span>
                  <span className="dashboard-metric-arrow" aria-hidden="true">↗</span>
                </article>
              ))}
            </div>
          </section>

          <section className="dashboard-invoices" id="invoice-list" aria-labelledby="invoice-list-title">
            <div className="dashboard-section-heading">
              <div>
                <h2 id="invoice-list-title">Recent Invoices</h2>
                <p>Your latest billing activity at a glance.</p>
              </div>
              <Link href="/dashboard#invoice-list">View all <span aria-hidden="true">→</span></Link>
            </div>

            {error && (
              <p className="dashboard-error" role="alert">
                {error}
              </p>
            )}

            <div className="dashboard-invoice-table">
              <div className="dashboard-invoice-row dashboard-invoice-row--header">
                <span>Invoice</span>
                <span>Client</span>
                <span>Issue date</span>
                <span>Amount</span>
                <span>Status</span>
              </div>
              {!loading && invoices.length === 0 && !error && (
                <div className="dashboard-empty-state">
                  <span className="dashboard-empty-icon">
                    <DashboardIcon name="invoice" />
                  </span>
                  <strong>No invoices yet</strong>
                  <span>Your first invoice will appear here once it’s created.</span>
                  <Link className="dashboard-empty-link" href="/dashboard#invoice-list">
                    Create your first invoice <span aria-hidden="true">→</span>
                  </Link>
                </div>
              )}
              {invoices.slice(0, 5).map((invoice) => (
                <div className="dashboard-invoice-row" key={invoice.id}>
                  <span className="dashboard-invoice-number">{invoice.invoiceNumber}</span>
                  <span>{invoice.clientName}</span>
                  <span>{date(invoice.issuedAt)}</span>
                  <strong>{amount(invoice.totalAmount, invoice.currency)}</strong>
                  <span className={`dashboard-status dashboard-status--${invoice.status.toLowerCase()}`}>
                    {statusLabel(invoice.status)}
                  </span>
                </div>
              ))}
              {loading && (
                <div className="dashboard-loading" role="status">
                  Loading your invoices…
                </div>
              )}
            </div>
          </section>

          <div className="dashboard-anchor-target" id="clients" />
          <div className="dashboard-anchor-target" id="templates" />
          <div className="dashboard-anchor-target" id="settings" />
          <div className="dashboard-anchor-target" id="help" />
        </main>
      </div>
    </div>
  );
}
