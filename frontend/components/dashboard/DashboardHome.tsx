"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  clearAuthSession,
  logoutAuthUser,
  restoreAuthSession,
} from "../../lib/auth/auth-api";
import { listInvoices, type InvoiceSummary } from "../../lib/api/invoices";
import { fetchDashboardStats, type DashboardStats } from "../../lib/api/dashboard";
import { fetchUserProfile } from "../../lib/api/settings";
import { formatWorkspaceDisplay, formatOwnerName } from "../../lib/utils/workspace";
import UserAvatar from "../auth/UserAvatar";
import NotificationBell from "../notifications/NotificationBell";
import BrandLogo from "../ui/BrandLogo";

const PAGE_SIZE = 5;

const SIDEBAR_LABEL_SELECTOR =
  ".dash-brand, .dash-workspace-copy, .dash-workspace-chevron, .dash-nav-heading, .dash-nav-link span:not(.dash-nav-tooltip), .dash-quick-card, .dash-profile-copy";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP);
}

interface NavItem {
  label: string;
  href: string;
  icon: string;
  active?: boolean;
  showCount?: boolean;
}

const navigation: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: "/figma/dashboard/nav-dashboard.svg",
    active: true,
  },
  {
    label: "Create Invoice",
    href: "/create",
    icon: "/figma/dashboard/nav-create.svg",
  },
  {
    label: "Clients",
    href: "/clients",
    icon: "/figma/dashboard/nav-clients.svg",
  },
  {
    label: "Templates",
    href: "/templates",
    icon: "/figma/dashboard/nav-templates.svg",
  },
];

const preferences = [
  {
    label: "Settings",
    href: "/settings",
    icon: "/figma/dashboard/nav-settings.svg",
  },
  {
    label: "Help & Support",
    href: "/help",
    icon: "/figma/dashboard/nav-help.svg",
  },
];

const statusFilters = [
  { value: "ALL", label: "All status" },
  { value: "PENDING", label: "Pending" },
  { value: "PAID", label: "Paid" },
  { value: "OVERDUE", label: "Overdue" },
  { value: "DRAFT", label: "Draft" },
  { value: "CANCELLED", label: "Cancelled" },
] as const;

type StatusFilter = (typeof statusFilters)[number]["value"];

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
    return new Intl.NumberFormat("en-US", {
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
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(parsed);
}

function statusLabel(status: InvoiceSummary["status"]): string {
  switch (status) {
    case "SENT":
      return "Pending";
    case "VIEWED":
      return "Viewed";
    case "PAID":
      return "Paid";
    case "OVERDUE":
      return "Overdue";
    case "CANCELLED":
      return "Cancelled";
    default:
      return "Draft";
  }
}

function statusTone(status: InvoiceSummary["status"]): string {
  switch (status) {
    case "SENT":
    case "VIEWED":
      return "pending";
    case "PAID":
      return "paid";
    case "OVERDUE":
      return "overdue";
    case "CANCELLED":
      return "cancelled";
    default:
      return "draft";
  }
}

function matchesFilter(invoice: InvoiceSummary, filter: StatusFilter): boolean {
  if (filter === "ALL") return true;
  if (filter === "PENDING") {
    return invoice.status === "SENT" || invoice.status === "VIEWED";
  }
  return invoice.status === filter;
}

function pageNumbers(current: number, total: number): number[] {
  if (total <= 5) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }
  const start = Math.min(Math.max(current - 2, 1), total - 4);
  return Array.from({ length: 5 }, (_, index) => start + index);
}

export default function DashboardHome() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [userPhotoURL, setUserPhotoURL] = useState<string>();
  const [workspaceName, setWorkspaceName] = useState("");
  const [userRole, setUserRole] = useState("");
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const [statsError, setStatsError] = useState("");
  const [staleInvoices, setStaleInvoices] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [page, setPage] = useState(1);
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [navTooltip, setNavTooltip] = useState<{ label: string; top: number } | null>(null);
  const [openMenuInvoiceId, setOpenMenuInvoiceId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const sidebarReadyRef = useRef(false);
  const skipSidebarAnimationRef = useRef(false);

  useEffect(() => {
    let active = true;
    let controller = new AbortController();
    const refreshStats = () => {
      controller.abort();
      controller = new AbortController();
      void fetchDashboardStats(controller.signal)
        .then((stats) => {
          if (!active) return;
          setDashboardStats(stats);
          setStatsError("");
        })
        .catch((loadError: unknown) => {
          if (!active || (loadError instanceof DOMException && loadError.name === "AbortError")) return;
          setStatsError(loadError instanceof Error ? loadError.message : "Dashboard stats could not be loaded.");
        });
    };
    refreshStats();
    window.addEventListener("invoice-data-changed", refreshStats);
    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("invoice-data-changed", refreshStats);
    };
  }, []);

  useEffect(() => {
    let stored = false;
    try {
      stored = localStorage.getItem("invoicestudio_sidebar_collapsed") === "1";
    } catch {}
    if (stored) skipSidebarAnimationRef.current = true;
    setSidebarCollapsed(stored);
  }, []);

  useGSAP(
    () => {
      const page = pageRef.current;
      if (!page) return;
      const labels = gsap.utils.toArray<HTMLElement>(SIDEBAR_LABEL_SELECTOR, page);
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (!sidebarReadyRef.current || skipSidebarAnimationRef.current) {
        sidebarReadyRef.current = true;
        skipSidebarAnimationRef.current = false;
        page.classList.toggle("is-sidebar-collapsed", sidebarCollapsed);
        gsap.set(labels, { autoAlpha: sidebarCollapsed ? 0 : 1, x: 0 });
        return;
      }

      gsap.killTweensOf(labels);
      if (reduced) {
        page.classList.toggle("is-sidebar-collapsed", sidebarCollapsed);
        gsap.set(labels, { autoAlpha: sidebarCollapsed ? 0 : 1, x: 0 });
        return;
      }

      if (sidebarCollapsed) {
        gsap
          .timeline()
          .to(labels, {
            autoAlpha: 0,
            x: -8,
            duration: 0.32,
            stagger: 0.025,
            ease: "power2.inOut",
          })
          .add(() => page.classList.add("is-sidebar-collapsed"), 0.18);
      } else {
        page.classList.remove("is-sidebar-collapsed");
        gsap.set(labels, { autoAlpha: 0, x: -8 });
        gsap.to(labels, {
          autoAlpha: 1,
          x: 0,
          duration: 0.24,
          stagger: 0.03,
          ease: "power2.out",
          delay: 0.06,
        });
      }
    },
    { scope: pageRef, dependencies: [sidebarCollapsed], revertOnUpdate: false }
  );

  function toggleSidebarCollapsed() {
    setNavTooltip(null);
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("invoicestudio_sidebar_collapsed", next ? "1" : "0");
      } catch {}
      return next;
    });
  }

  function showNavTooltip(label: string, event: { currentTarget: HTMLAnchorElement }) {
    if (!sidebarCollapsed || window.innerWidth <= 1180) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setNavTooltip({ label, top: rect.top + rect.height / 2 });
  }

  useEffect(() => {
    function handlePointerDownOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuInvoiceId(null);
      }
    }
    document.addEventListener("mousedown", handlePointerDownOutside);
    return () => document.removeEventListener("mousedown", handlePointerDownOutside);
  }, []);

  function handleDeleteInvoice(id: string) {
    if (!confirm("Are you sure you want to delete this invoice?")) return;
    setInvoices((prev) => prev.filter((inv) => inv.id !== id));
    try {
      const raw = localStorage.getItem("invoicestudio_local_invoices");
      if (raw) {
        const arr = JSON.parse(raw);
        localStorage.setItem(
          "invoicestudio_local_invoices",
          JSON.stringify(arr.filter((i: { id: string }) => i.id !== id))
        );
      }
    } catch {}
    setOpenMenuInvoiceId(null);
  }

  function handleShareWhatsApp(invoice: InvoiceSummary) {
    setOpenMenuInvoiceId(null);
    router.push(`/create?id=${invoice.id}&whatsapp=1`);
  }

  function handleViewInvoice(invoice: InvoiceSummary) {
    setOpenMenuInvoiceId(null);
    router.push(`/create?id=${invoice.id}&preview=1`);
  }

  function handleDownloadPdf(invoice: InvoiceSummary) {
    setOpenMenuInvoiceId(null);
    router.push(`/create?id=${invoice.id}&download=1`);
  }

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    restoreAuthSession()
      .then((session) => {
        if (!session) {
          router.replace("/login");
          return;
        }
        window.dispatchEvent(new Event("invoice-data-changed"));
        setDisplayName(session.user.fullName?.trim() || session.user.email.split("@")[0]);
        setUserPhotoURL(session.user.photoURL);
        void fetchUserProfile().then((profile) => {
          if (!active || !profile) return;
          setDisplayName(profile.name || profile.email.split("@")[0]);
          setUserPhotoURL(profile.photoURL);
          setWorkspaceName(profile.organizationName ?? "");
          setUserRole(profile.organizationRole ?? "");
        });
        return listInvoices(controller.signal).then((backendInvoices) => {
          let localInvoices: InvoiceSummary[] = [];
          try {
            const raw = localStorage.getItem("invoicestudio_local_invoices");
            if (raw) localInvoices = JSON.parse(raw);
          } catch {}
          const backendIds = new Set(backendInvoices.map((i) => i.id));
          const uniqueLocal = localInvoices.filter((i) => !backendIds.has(i.id));
          setStaleInvoices(uniqueLocal.length > 0);
          setInvoices([...uniqueLocal, ...backendInvoices]);
        });
      })
      .catch((loadError: unknown) => {
        if (loadError instanceof DOMException && loadError.name === "AbortError") {
          return;
        }
        let localInvoices: InvoiceSummary[] = [];
        try {
          const raw = localStorage.getItem("invoicestudio_local_invoices");
          if (raw) localInvoices = JSON.parse(raw);
        } catch {}
        if (localInvoices.length > 0) {
          setStaleInvoices(true);
          setInvoices(localInvoices);
          return;
        }
        const message =
          loadError instanceof Error
            ? loadError.message
            : "We could not load your invoices. Please try again.";
        if (
          message.toLowerCase().includes("access token") ||
          message.toLowerCase().includes("session has expired") ||
          message.includes("401") ||
          message.toLowerCase().includes("unauthorized")
        ) {
          clearAuthSession();
          router.replace("/login");
          return;
        }
        setError(message);
      })
      .finally(() => setLoading(false));

    return () => {
      active = false;
      controller.abort();
    };
  }, [router]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileNavigationOpen(false);
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter]);

  const workspaceInfo = useMemo(() => {
    return formatWorkspaceDisplay(workspaceName, displayName);
  }, [workspaceName, displayName]);

  const metrics = useMemo(() => {
    const currency = dashboardStats?.currency ?? "USD";
    return [
      {
        label: "Total receivables",
        value: dashboardStats?.totalReceivables.amount ?? 0,
        icon: "/figma/dashboard/metric-receivables.svg",
      },
      {
        label: "Paid this month",
        value: dashboardStats?.paidThisMonth.amount ?? 0,
        icon: "/figma/dashboard/metric-paid.svg",
      },
      {
        label: "Pending invoices",
        value: dashboardStats?.pendingInvoices.amount ?? 0,
        icon: "/figma/dashboard/metric-pending.svg",
      },
      {
        label: "Overdue accounts",
        value: dashboardStats?.overdueAccounts.amount ?? 0,
        icon: "/figma/dashboard/metric-overdue.svg",
      },
    ].map((metric) => ({ ...metric, currency }));
  }, [dashboardStats]);

  const filteredInvoices = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return invoices.filter((invoice) => {
      if (!matchesFilter(invoice, statusFilter)) return false;
      if (!needle) return true;
      return [invoice.invoiceNumber, invoice.clientName, invoice.clientEmail]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle));
    });
  }, [invoices, query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredInvoices.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visibleInvoices = filteredInvoices.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const rangeStart =
    filteredInvoices.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, filteredInvoices.length);
  const pages = pageNumbers(currentPage, totalPages);
  const activeFilter =
    statusFilters.find((filter) => filter.value === statusFilter) ??
    statusFilters[0];

  async function signOut() {
    await logoutAuthUser();
    router.replace("/login");
  }

  return (
    <div className="dashboard-page" ref={pageRef}>
      {sidebarCollapsed && (
        <div
          className={`dash-nav-tooltip${navTooltip ? " is-visible" : ""}`}
          style={{ top: navTooltip?.top ?? 0 }}
          role="tooltip"
        >
          {navTooltip?.label ?? ""}
        </div>
      )}
      <button
        className={`dash-scrim${mobileNavigationOpen ? " is-visible" : ""}`}
        type="button"
        aria-label="Close workspace navigation"
        tabIndex={mobileNavigationOpen ? 0 : -1}
        onClick={() => setMobileNavigationOpen(false)}
      />

      <aside
        className={`dash-sidebar${mobileNavigationOpen ? " is-open" : ""}`}
        aria-label="Workspace navigation"
      >
        <div className="dash-sidebar-header">
          <BrandLogo href="/dashboard" />
          <button
            className="dash-sidebar-toggle"
            type="button"
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={toggleSidebarCollapsed}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect width="18" height="18" x="3" y="3" rx="4" />
              <path d="M9 3v18" />
            </svg>
          </button>
        </div>

        <div className="dash-sidebar-main">
          <div className="dash-workspace">
            <span className="dash-workspace-avatar">{workspaceInfo.initials}</span>
            <div className="dash-workspace-copy">
              <small>WORKSPACE</small>
              <strong title={workspaceInfo.name}>{workspaceInfo.name}</strong>
            </div>
          </div>

          <nav className="dash-nav-groups" aria-label="Main">
            <div className="dash-nav-group">
              <div className="dash-nav">
                {navigation.map((item) => (
                  <Link
                    className={`dash-nav-link${item.active ? " is-active" : ""}`}
                    href={item.href}
                    key={item.label}
                    title={sidebarCollapsed ? undefined : item.label}
                    onMouseEnter={(event) => showNavTooltip(item.label, event)}
                    onMouseLeave={() => setNavTooltip(null)}
                    onFocus={(event) => showNavTooltip(item.label, event)}
                    onBlur={() => setNavTooltip(null)}
                    onClick={() => setMobileNavigationOpen(false)}
                  >
                    <img src={item.icon} alt="" />
                    <span>{item.label}</span>
                    {item.showCount && (
                      <span className="dash-nav-count">{invoices.length}</span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
            <div className="dash-nav-group">
              <div className="dash-nav">
                {preferences.map((item) => (
                  <Link
                    className="dash-nav-link"
                    href={item.href}
                    key={item.label}
                    title={sidebarCollapsed ? undefined : item.label}
                    onMouseEnter={(event) => showNavTooltip(item.label, event)}
                    onMouseLeave={() => setNavTooltip(null)}
                    onFocus={(event) => showNavTooltip(item.label, event)}
                    onBlur={() => setNavTooltip(null)}
                    onClick={() => setMobileNavigationOpen(false)}
                  >
                    <img src={item.icon} alt="" />
                    <span>{item.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          </nav>

          <Link className="dash-quick-card" href="/dashboard#help">
            <span className="dash-quick-inner">
              <img
                className="dash-quick-icon"
                src="/figma/dashboard/quick-start.svg"
                alt=""
              />
              <strong>Quick start guide</strong>
              <span className="dash-quick-copy">
                Learn how to send your first invoice in a few minutes
              </span>
              <span className="dash-quick-button">
                Open guide
                <img
                  className="dash-quick-arrow"
                  src="/figma/dashboard/arrow-right.svg"
                  alt=""
                />
              </span>
            </span>
          </Link>
        </div>

        <div className="dash-sidebar-bottom">
          <div className="dash-sidebar-profile">
            <UserAvatar className="dash-profile-avatar" name={displayName} photoURL={userPhotoURL} />
            <span className="dash-profile-copy">
              <strong title={displayName}>{formatOwnerName(displayName)}</strong>
              <small>{userRole || "Owner"}</small>
            </span>
            <button
              className="dash-profile-logout"
              type="button"
              aria-label="Sign out"
              title="Sign out"
              onClick={signOut}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      <div className="dash-main">
        <header className="dash-topbar">
          <label className="dash-global-search">
            <img src="/figma/dashboard/table-search.svg" alt="" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search invoices..."
              aria-label="Search invoices"
            />
          </label>
          <div className="dash-topbar-actions">
            <button
              className="dash-mobile-menu"
              type="button"
              aria-label={
                mobileNavigationOpen
                  ? "Close workspace navigation"
                  : "Open workspace navigation"
              }
              aria-expanded={mobileNavigationOpen}
              onClick={() => setMobileNavigationOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>
            <NotificationBell className="dash-notification" />
            <button
              className="dash-account"
              type="button"
              aria-label="Sign out"
              title="Sign out"
              onClick={signOut}
            >
              <UserAvatar className="dash-account-avatar" name={displayName} photoURL={userPhotoURL} />
              <span>{displayName || "—"}</span>
              <img
                className="dash-account-chevron"
                src="/figma/dashboard/chevron-down-small.svg"
                alt=""
              />
            </button>
          </div>
        </header>

        <main className="dash-content">
          <section className="dash-welcome">
            <div className="dash-welcome-copy">
              <h1>Welcome{displayName ? ` ${displayName}` : ""}!</h1>
              <p>
                Create professional invoices in seconds, manage your clients,
                track payments, and keep every part of your invoicing process
                organized in one place.
              </p>
            </div>
            <Link className="dash-create-button" href="/create">
              + Create New Invoice
            </Link>
          </section>

          {(staleInvoices || statsError) && (
            <p className="dash-data-notice" role="status">
              {staleInvoices
                ? "Offline/stale data: saved local invoices are being shown. Dashboard cards use server data only."
                : `Dashboard stats are unavailable: ${statsError}`}
              {staleInvoices && statsError ? ` Dashboard cards are unavailable: ${statsError}` : ""}
            </p>
          )}

          <section className="dash-metrics" aria-label="Invoice overview">
            {metrics.map((metric) => (
              <article className="dash-metric" key={metric.label}>
                <div className="dash-metric-top">
                  <span className="dash-metric-label">{metric.label}</span>
                  <span className="dash-metric-icon">
                    <img src={metric.icon} alt="" />
                  </span>
                  <span className="dash-metric-underline" aria-hidden="true" />
                </div>
                <strong>
                  {!dashboardStats || statsError
                    ? "—"
                    : amount(metric.value, metric.currency)}
                </strong>
              </article>
            ))}
          </section>

          <section
            className="dash-table-card"
            id="invoice-list"
            aria-labelledby="invoice-list-title"
          >
            <div className="dash-table-toolbar">
              <h2 id="invoice-list-title">All Invoices</h2>
              <div className="dash-table-controls">
                <label className="dash-table-search">
                  <img src="/figma/dashboard/table-search.svg" alt="" />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search invoices..."
                    aria-label="Search invoices"
                  />
                </label>
                <label className="dash-status-filter">
                  <img src="/figma/dashboard/filter.svg" alt="" />
                  <span>{activeFilter.label}</span>
                  <img
                    className="dash-status-filter-chevron"
                    src="/figma/dashboard/filter-chevron.svg"
                    alt=""
                  />
                  <select
                    value={statusFilter}
                    onChange={(event) =>
                      setStatusFilter(event.target.value as StatusFilter)
                    }
                    aria-label="Filter invoices by status"
                  >
                    {statusFilters.map((filter) => (
                      <option value={filter.value} key={filter.value}>
                        {filter.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="dash-table-scroll">
              <div className="dash-table-head">
                <span>Invoice</span>
                <span className="dash-head-client">Client</span>
                <span className="dash-head-issue">Issue date</span>
                <span className="dash-head-due">Due date</span>
                <span className="dash-head-amount">Amount</span>
                <span className="dash-head-status">Status</span>
                <span />
                {[142, 318, 490, 649, 799].map((left) => (
                  <span
                    className="dash-column-divider"
                    style={{ left }}
                    key={left}
                    aria-hidden="true"
                  />
                ))}
              </div>

              <div className="dash-table-body">
                {error && (
                  <p className="dash-error" role="alert">
                    {error}
                  </p>
                )}

                {loading && (
                  <div className="dash-skeleton-rows" role="status" aria-label="Loading invoices">
                    {[1, 2, 3, 4, 5].map((idx) => (
                      <div className="dash-table-row dash-skeleton-row" key={idx}>
                        <span className="dash-skeleton-box" style={{ width: 68 }} />
                        <div className="dash-client">
                          <span className="dash-skeleton-circle" />
                          <span className="dash-skeleton-box" style={{ width: 110 }} />
                        </div>
                        <span className="dash-skeleton-box" style={{ width: 75 }} />
                        <span className="dash-skeleton-box" style={{ width: 75 }} />
                        <span className="dash-skeleton-box" style={{ width: 65 }} />
                        <span className="dash-skeleton-box" style={{ width: 60, borderRadius: 20 }} />
                        <span className="dash-row-menu" />
                      </div>
                    ))}
                  </div>
                )}

                {!loading && !error && filteredInvoices.length === 0 && (
                  <div className="dash-empty">
                    <svg
                      width="32"
                      height="36"
                      viewBox="0 0 24 28"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="dash-empty-icon"
                      aria-hidden="true"
                    >
                      <rect
                        x="2.5"
                        y="2.5"
                        width="19"
                        height="23"
                        rx="3.5"
                        stroke="#a39582"
                        strokeWidth="1.8"
                      />
                      <line
                        x1="7"
                        y1="8"
                        x2="17"
                        y2="8"
                        stroke="#a39582"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                      <line
                        x1="7"
                        y1="13"
                        x2="15"
                        y2="13"
                        stroke="#a39582"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                      <line
                        x1="7"
                        y1="18"
                        x2="12"
                        y2="18"
                        stroke="#a39582"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                    </svg>
                    <strong>
                      {invoices.length === 0
                        ? "Abhi koi invoice nahi, pehla banao"
                        : "No invoices match your filters"}
                    </strong>
                    <span>
                      {invoices.length === 0
                        ? "Invoice banate hi yahan dikhne lagenge."
                        : "Try a different search term or status filter."}
                    </span>
                    {invoices.length === 0 && (
                      <Link className="dash-empty-link" href="/create">
                        + Create New Invoice
                      </Link>
                    )}
                  </div>
                )}

                {!loading &&
                  !error &&
                  visibleInvoices.map((invoice) => (
                    <div className="dash-table-row" key={invoice.id}>
                      <span className="dash-invoice-number">
                        {invoice.invoiceNumber}
                      </span>
                      <div className="dash-client">
                        <span className="dash-client-avatar">
                          {initials(invoice.clientName)}
                        </span>
                        <span className="dash-client-copy">
                          <strong>{invoice.clientName}</strong>
                          {invoice.clientEmail && (
                            <small>{invoice.clientEmail}</small>
                          )}
                        </span>
                      </div>
                      <span className="dash-cell-muted">
                        {date(invoice.issuedAt)}
                      </span>
                      <span className="dash-cell-muted">
                        {date(invoice.dueAt)}
                      </span>
                      <strong className="dash-invoice-amount">
                        {amount(invoice.totalAmount, invoice.currency)}
                      </strong>
                      <span
                        className={`dash-status dash-status--${statusTone(
                          invoice.status,
                        )}`}
                      >
                        {statusLabel(invoice.status)}
                      </span>
                      <div
                        className={`dash-row-menu-wrap${openMenuInvoiceId === invoice.id ? " is-active" : ""}`}
                        ref={openMenuInvoiceId === invoice.id ? menuRef : null}
                      >
                        <button
                          className={`dash-row-menu${openMenuInvoiceId === invoice.id ? " is-open" : ""}`}
                          type="button"
                          aria-label={`Options for invoice ${invoice.invoiceNumber}`}
                          aria-expanded={openMenuInvoiceId === invoice.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuInvoiceId((curr) => (curr === invoice.id ? null : invoice.id));
                          }}
                        >
                          <img src="/figma/dashboard/kebab.svg" alt="" />
                        </button>

                        {openMenuInvoiceId === invoice.id && (
                          <div
                            className="dash-row-dropdown"
                            role="menu"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              className="dash-dropdown-item"
                              role="menuitem"
                              onClick={() => handleViewInvoice(invoice)}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                                <circle cx="12" cy="12" r="3" />
                              </svg>
                              <span>View Invoice</span>
                            </button>

                            <button
                              type="button"
                              className="dash-dropdown-item"
                              role="menuitem"
                              onClick={() => router.push(`/create?id=${invoice.id}`)}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M12 20h9" />
                                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                              </svg>
                              <span>Edit Invoice</span>
                            </button>

                            <button
                              type="button"
                              className="dash-dropdown-item"
                              role="menuitem"
                              onClick={() => handleDownloadPdf(invoice)}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="7 10 12 15 17 10" />
                                <line x1="12" y1="15" x2="12" y2="3" />
                              </svg>
                              <span>Download PDF</span>
                            </button>

                            <button
                              type="button"
                              className="dash-dropdown-item"
                              role="menuitem"
                              onClick={() => handleShareWhatsApp(invoice)}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                              </svg>
                              <span>Send via WhatsApp</span>
                            </button>

                            <div className="dash-dropdown-divider" />

                            <button
                              type="button"
                              className="dash-dropdown-item dash-dropdown-item--danger"
                              role="menuitem"
                              onClick={() => handleDeleteInvoice(invoice.id)}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              </svg>
                              <span>Delete Invoice</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            <div className="dash-table-footer">
              <p>
                Showing {rangeStart}–{rangeEnd} of {filteredInvoices.length}{" "}
                invoices
              </p>
              <div className="dash-pagination">
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={currentPage === 1}
                >
                  Previous
                </button>
                {pages.map((pageNumber) => (
                  <button
                    className={pageNumber === currentPage ? "is-active" : ""}
                    type="button"
                    key={pageNumber}
                    aria-current={pageNumber === currentPage ? "page" : undefined}
                    onClick={() => setPage(pageNumber)}
                  >
                    {pageNumber}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setPage((value) => Math.min(totalPages, value + 1))
                  }
                  disabled={currentPage === totalPages}
                >
                  Next
                </button>
              </div>
            </div>
          </section>

          <div className="dash-anchor" id="clients" />
          <div className="dash-anchor" id="templates" />
          <div className="dash-anchor" id="settings" />
          <div className="dash-anchor" id="help" />
        </main>
      </div>
    </div>
  );
}
