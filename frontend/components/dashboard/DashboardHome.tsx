"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  clearAuthSession,
  getCachedAuthUser,
  getValidAccessToken,
  restoreAuthSession,
} from "../../lib/auth/auth-api";
import { listInvoices, updateInvoiceStatus, type InvoiceSummary } from "../../lib/api/invoices";
import type { InvoiceStatus } from "../../lib/dashboard/types";
import { fetchDashboardStats, type DashboardStats } from "../../lib/api/dashboard";
import { formatCurrencyAmount } from "../../lib/format/currency";
import { fetchUserProfile } from "../../lib/api/settings";
import SendInvoiceModal from "../invoices/SendInvoiceModal";
import NotificationBell from "../notifications/NotificationBell";
import { useWorkspaceSidebarState } from "../layout/WorkspaceSidebarState";
import AppProfileMenu from "../layout/AppProfileMenu";
import { useConfirmation } from "../ui/ConfirmationProvider";
import { Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/ToastProvider";

const PAGE_SIZE = 5;

const statusFilters = [
  { value: "ALL", label: "All status" },
  { value: "PENDING", label: "Pending" },
  { value: "PAID", label: "Paid" },
  { value: "OVERDUE", label: "Overdue" },
  { value: "DRAFT", label: "Draft" },
  { value: "CANCELLED", label: "Cancelled" },
] as const;

type StatusFilter = (typeof statusFilters)[number]["value"];

const selectableInvoiceStatuses: InvoiceStatus[] = [
  "DRAFT",
  "SENT",
  "PAID",
  "OVERDUE",
  "CANCELLED",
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
  return formatCurrencyAmount(value, currency);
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
    return (
      (invoice.status as string) === "PENDING" ||
      invoice.status === "SENT" ||
      invoice.status === "VIEWED"
    );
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
  const confirm = useConfirmation();
  const [displayName, setDisplayName] = useState("");
  const [userPhotoURL, setUserPhotoURL] = useState<string | undefined>();
  useEffect(() => {
    const cached = getCachedAuthUser();
    if (!cached) return;
    if (cached.fullName) setDisplayName(cached.fullName);
    if (cached.photoURL) setUserPhotoURL(cached.photoURL);
  }, []);
  const [workspaceName, setWorkspaceName] = useState("");
  const [userRole, setUserRole] = useState("");
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const [statsError, setStatsError] = useState("");
  const [staleInvoices, setStaleInvoices] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [globalQuery, setGlobalQuery] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const statusDropdownRef = useRef<HTMLDivElement | null>(null);
  const [openRowStatusId, setOpenRowStatusId] = useState<string | null>(null);
  const [openRowStatusPos, setOpenRowStatusPos] = useState<{
    top: number;
    left: number;
    openUp: boolean;
  } | null>(null);
  const rowStatusRef = useRef<HTMLDivElement | null>(null);
  const rowStatusMenuRef = useRef<HTMLDivElement | null>(null);
  const [page, setPage] = useState(1);
  const {
    isMobileOpen: mobileNavigationOpen,
    toggleMobileOpen: toggleMobileNavigation,
    closeMobile: closeMobileNavigation,
  } = useWorkspaceSidebarState();
  const showToast = useToast();
  const [openMenuInvoiceId, setOpenMenuInvoiceId] = useState<string | null>(null);
  const [openMenuUpward, setOpenMenuUpward] = useState(false);
  const [openRowStatusUpward, setOpenRowStatusUpward] = useState(false);
  const [sendInvoice, setSendInvoice] = useState<InvoiceSummary | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);

  function shouldOpenUpward(trigger: HTMLElement, estimatedHeight: number): boolean {
    const scrollEl = tableScrollRef.current;
    if (!scrollEl) return false;
    const scrollRect = scrollEl.getBoundingClientRect();
    const btnRect = trigger.getBoundingClientRect();
    const spaceBelow = scrollRect.bottom - btnRect.bottom;
    const spaceAbove = btnRect.top - scrollRect.top - 44;
    return spaceBelow < estimatedHeight && spaceAbove >= spaceBelow;
  }

  useEffect(() => {
    if (!openRowStatusId) return;
    const close = () => setOpenRowStatusId(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [openRowStatusId]);

  useEffect(() => {
    let active = true;
    let controller = new AbortController();
    const refreshStats = () => {
      controller.abort();
      controller = new AbortController();
      setStatsError("");
      void fetchDashboardStats(controller.signal)
        .then((stats) => {
          if (!active) return;
          setDashboardStats(stats);
          setStatsError("");
        })
        .catch((loadError: unknown) => {
          if (!active || (loadError instanceof DOMException && loadError.name === "AbortError")) return;
          const msg = loadError instanceof Error ? loadError.message : "";
          setDashboardStats(null);
          setStatsError(msg || "Dashboard stats could not be loaded.");
        });
    };
    // Wait for restoreAuthSession() before requesting protected dashboard stats.
    window.addEventListener("invoice-data-changed", refreshStats);
    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("invoice-data-changed", refreshStats);
    };
  }, []);

  useEffect(() => {
    function handlePointerDownOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuInvoiceId(null);
      }
      if (
        statusDropdownRef.current &&
        !statusDropdownRef.current.contains(e.target as Node)
      ) {
        setStatusDropdownOpen(false);
      }
      if (
        rowStatusRef.current &&
        !rowStatusRef.current.contains(e.target as Node) &&
        !rowStatusMenuRef.current?.contains(e.target as Node)
      ) {
        setOpenRowStatusId(null);
      }
    }
    document.addEventListener("mousedown", handlePointerDownOutside);
    return () => document.removeEventListener("mousedown", handlePointerDownOutside);
  }, []);

function canTransition(from: InvoiceStatus, to: InvoiceStatus): boolean {
  const valid: Record<InvoiceStatus, InvoiceStatus[]> = {
    DRAFT: ["SENT", "CANCELLED"],
    SENT: ["PAID", "OVERDUE", "CANCELLED"],
    VIEWED: ["PAID", "OVERDUE", "CANCELLED"],
    OVERDUE: ["PAID", "CANCELLED"],
    PAID: [],
    CANCELLED: [],
  };
  return valid[from]?.includes(to) ?? false;
}

async function handleStatusChange(invoiceId: string, newStatus: InvoiceStatus) {
  setOpenRowStatusId(null);
  const invoice = invoices.find((inv) => inv.id === invoiceId);
  const currentStatus = invoice?.status;
  if (!currentStatus || currentStatus === newStatus) return;
  if (!canTransition(currentStatus, newStatus)) {
    showToast(`Cannot change status from ${statusLabel(currentStatus).toLowerCase()} to ${statusLabel(newStatus).toLowerCase()}.`, { type: "error", duration: 4800 });
    return;
  }

    let previousLocalInvoices: InvoiceSummary[] | null = null;
    try {
      const raw = localStorage.getItem("invoicestudio_local_invoices");
      if (raw) previousLocalInvoices = JSON.parse(raw);
    } catch {}

    // Optimistically update local state immediately
    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId ? { ...inv, status: newStatus } : inv
      )
    );

    // Update localStorage fallback
    try {
      const raw = localStorage.getItem("invoicestudio_local_invoices");
      if (raw) {
        const list = JSON.parse(raw);
        const updated = list.map((inv: InvoiceSummary) =>
          inv.id === invoiceId ? { ...inv, status: newStatus } : inv
        );
        localStorage.setItem("invoicestudio_local_invoices", JSON.stringify(updated));
      }
    } catch {}

    const successMessage = `Invoice status changed to ${statusLabel(newStatus).toLowerCase()} successfully.`;

    if (previousLocalInvoices?.some((invoice) => invoice.id === invoiceId)) {
      showToast(successMessage, { type: "success", duration: 4800 });
      return;
    }

    let token: string | null = null;
    try {
      token = await getValidAccessToken();
    } catch {
      // Treat refresh failures as an unavailable session and restore the prior status.
    }
    if (!token) {
      setInvoices((prev) =>
        prev.map((inv) => inv.id === invoiceId ? { ...inv, status: currentStatus } : inv),
      );
      if (previousLocalInvoices) {
        try {
          localStorage.setItem("invoicestudio_local_invoices", JSON.stringify(previousLocalInvoices));
        } catch {}
      }
      showToast("Your session has expired. Please sign in again.", { type: "error" });
      return;
    }

    // Persist to backend
    try {
      await updateInvoiceStatus(invoiceId, newStatus);
      showToast(successMessage, { type: "success", duration: 4800 });
    } catch (err) {
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === invoiceId ? { ...inv, status: currentStatus } : inv
        )
      );
      if (previousLocalInvoices) {
        try {
          localStorage.setItem(
            "invoicestudio_local_invoices",
            JSON.stringify(previousLocalInvoices)
          );
        } catch {}
      }
      showToast(
        err instanceof Error
          ? err.message
          : "Invoice status could not be updated. Please try again.",
        {
          type: "error",
          duration: 4800,
        },
      );
      console.error("Failed to update status on server:", err);
    }
  }

  async function handleDeleteInvoice(id: string) {
    if (!await confirm({
      title: "Delete invoice?",
      message: "This invoice will be permanently removed.",
      confirmLabel: "Delete invoice",
      tone: "danger",
    })) return;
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
    showToast("Invoice deleted successfully.", { type: "success", duration: 4800 });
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
          let localInvoices: InvoiceSummary[] = [];
          try {
            const raw = localStorage.getItem("invoicestudio_local_invoices");
            const stored: unknown = raw ? JSON.parse(raw) : [];
            if (Array.isArray(stored)) localInvoices = stored as InvoiceSummary[];
          } catch {}
          if (active && localInvoices.length > 0) {
            setDisplayName("Guest");
            setWorkspaceName("Local workspace");
            setStaleInvoices(true);
            setInvoices(localInvoices);
          } else if (active) {
            router.replace("/login");
          }
          return;
        }
        void fetchDashboardStats()
          .then((stats) => {
            if (!active) return;
            setDashboardStats(stats);
            setStatsError("");
          })
          .catch((statsLoadError: unknown) => {
            if (!active) return;
            setDashboardStats(null);
            setStatsError(
              statsLoadError instanceof Error
                ? statsLoadError.message
                : "Dashboard stats could not be loaded.",
            );
          });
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
        closeMobileNavigation();
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => {
      window.removeEventListener("keydown", handleShortcut);
    };
  }, [closeMobileNavigation]);

  useEffect(() => {
    setPage(1);
  }, [globalQuery, query, statusFilter]);

  const resolvedStats = dashboardStats;

  const metrics = useMemo(() => {
    const currency = resolvedStats?.currency ?? "USD";
    return [
      {
        label: "Total receivables",
        value: resolvedStats?.totalReceivables.amount ?? 0,
        byCurrency: resolvedStats?.totalReceivables.byCurrency ?? {},
        icon: "/figma/dashboard/metric-receivables.svg",
      },
      {
        label: "Paid this month",
        value: resolvedStats?.paidThisMonth.amount ?? 0,
        byCurrency: resolvedStats?.paidThisMonth.byCurrency ?? {},
        icon: "/figma/dashboard/metric-paid.svg",
      },
      {
        label: "Pending invoices",
        value: resolvedStats?.pendingInvoices.amount ?? 0,
        byCurrency: resolvedStats?.pendingInvoices.byCurrency ?? {},
        icon: "/figma/dashboard/metric-pending.svg",
      },
      {
        label: "Overdue accounts",
        value: resolvedStats?.overdueAccounts.amount ?? 0,
        byCurrency: resolvedStats?.overdueAccounts.byCurrency ?? {},
        icon: "/figma/dashboard/metric-overdue.svg",
      },
    ].map((metric) => ({ ...metric, currency }));
  }, [resolvedStats]);

  const filteredInvoices = useMemo(() => {
    const globalNeedle = globalQuery.trim().toLowerCase();
    const tableNeedle = query.trim().toLowerCase();
    const needle = globalNeedle || tableNeedle;
    return invoices.filter((invoice) => {
      if (!globalNeedle && !matchesFilter(invoice, statusFilter)) return false;
      if (!needle) return true;
      return [invoice.invoiceNumber, invoice.clientName, invoice.clientEmail, invoice.clientCompany]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle));
    });
  }, [invoices, globalQuery, query, statusFilter]);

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
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: invoices.length,
      PENDING: 0,
      PAID: 0,
      OVERDUE: 0,
      DRAFT: 0,
      CANCELLED: 0,
    };
    for (const inv of invoices) {
      if (inv.status === "PAID") {
        counts.PAID++;
      } else if (
        inv.status === "SENT" ||
        inv.status === "VIEWED" ||
        (inv.status as string) === "PENDING"
      ) {
        counts.PENDING++;
      } else if (inv.status === "OVERDUE") {
        counts.OVERDUE++;
      } else if (inv.status === "DRAFT") {
        counts.DRAFT++;
      } else if (inv.status === "CANCELLED") {
        counts.CANCELLED++;
      }
    }
    return counts;
  }, [invoices]);

  const activeFilter =
    statusFilters.find((filter) => filter.value === statusFilter) ??
    statusFilters[0];

  return (
    <div
      className={`app-workspace-pane${statusDropdownOpen ? " has-status-menu-open" : ""}`}
    >
      <div className="dash-main">
        <header className="dash-topbar">
          <label className="dash-global-search">
            <img src="/figma/dashboard/table-search.svg" alt="" />
            <input
              type="search"
              value={globalQuery}
              onChange={(event) => {
                setGlobalQuery(event.target.value);
                setQuery("");
                setStatusFilter("ALL");
              }}
              placeholder="Search all invoices and clients"
              aria-label="Search all invoices and clients"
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
              onClick={toggleMobileNavigation}
            >
              <span />
              <span />
              <span />
            </button>
            <NotificationBell className="dash-notification" />
            <AppProfileMenu
              name={displayName}
              photoURL={userPhotoURL}
              triggerClassName="dash-account"
              avatarClassName="dash-account-avatar"
            />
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

          {staleInvoices && (
            <p className="dash-data-notice" role="status">
              Offline/stale data: saved local invoices are being shown in the table. Dashboard cards require server data.
            </p>
          )}

          {statsError && (
            <p className="dash-data-notice" role="alert">
              Dashboard stats could not be loaded from the server: {statsError}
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
                <strong>{loading && !dashboardStats
                  ? <Skeleton width={96} height={26} />
                  : !dashboardStats
                    ? "—"
                    : Object.keys(metric.byCurrency ?? {}).length > 0
                    ? Object.entries(metric.byCurrency ?? {}).map(([currency, value]) => (
                      <span key={currency} className="dash-metric-currency">{amount(value, currency)}</span>
                    ))
                    : amount(metric.value, metric.currency)}</strong>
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
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setGlobalQuery("");
                    }}
                    placeholder="Search this list"
                    aria-label="Search invoices in this list"
                  />
                </label>
                <div className="dash-status-filter-wrap" ref={statusDropdownRef}>
                  <button
                    type="button"
                    className={`dash-status-filter-btn ${statusDropdownOpen ? "is-open" : ""}`}
                    onClick={() => setStatusDropdownOpen((prev) => !prev)}
                    aria-haspopup="listbox"
                    aria-expanded={statusDropdownOpen}
                  >
                    <img src="/figma/dashboard/filter.svg" alt="" />
                    <span>{activeFilter.label}</span>
                    <img
                      className={`dash-status-filter-chevron ${statusDropdownOpen ? "is-open" : ""}`}
                      src="/figma/dashboard/filter-chevron.svg"
                      alt=""
                    />
                  </button>

                  {statusDropdownOpen && (
                    <div className="dash-status-dropdown-menu" role="listbox">
                      {statusFilters.map((filter) => {
                        const isSelected = filter.value === statusFilter;
                        return (
                          <button
                            type="button"
                            key={filter.value}
                            className={`dash-status-dropdown-item ${isSelected ? "is-selected" : ""}`}
                            onClick={() => {
                              setStatusFilter(filter.value);
                              setStatusDropdownOpen(false);
                            }}
                            role="option"
                            aria-selected={isSelected}
                          >
                            <span className={`dash-status-dot dash-status-dot--${filter.value.toLowerCase()}`} />
                            <span className="dash-status-dropdown-label">{filter.label}</span>
                            <span className="dash-status-count-badge">
                              {statusCounts[filter.value] ?? 0}
                            </span>
                            {isSelected && <span className="dash-status-check">✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="dash-table-scroll" ref={tableScrollRef}>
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
                        ? "No invoices yet. Create your first one."
                        : "No invoices match your filters"}
                    </strong>
                    <span>
                      {invoices.length === 0
                        ? "Invoices you create will appear here."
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
                  visibleInvoices.map((invoice) => {
                    const canChangeStatus = true;
                    const badgeTitle =
                      invoice.status === "CANCELLED"
                        ? "This invoice is cancelled and cannot be changed."
                        : invoice.status === "PAID"
                          ? "Paid invoices are locked."
                          : "Open this draft from the row or options menu to edit it.";
                    return (
                    <div
                      className={`dash-table-row${invoice.status === "DRAFT" ? " is-draft-row" : ""}`}
                      key={invoice.id}
                      onClick={() => {
                        if (invoice.status === "DRAFT") router.push(`/create?id=${invoice.id}`);
                      }}
                      onKeyDown={(event) => {
                        if (
                          invoice.status === "DRAFT" &&
                          (event.key === "Enter" || event.key === " ")
                        ) {
                          event.preventDefault();
                          router.push(`/create?id=${invoice.id}`);
                        }
                      }}
                      role={invoice.status === "DRAFT" ? "button" : undefined}
                      tabIndex={invoice.status === "DRAFT" ? 0 : undefined}
                      aria-label={
                        invoice.status === "DRAFT"
                          ? `Open draft invoice ${invoice.invoiceNumber}`
                          : undefined
                      }
                    >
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
                      <div
                        className={`dash-row-status-wrap${openRowStatusId === invoice.id ? " is-active" : ""}`}
                        ref={openRowStatusId === invoice.id ? rowStatusRef : null}
                        onClick={(event) => event.stopPropagation()}
                      >
                        {canChangeStatus ? (
                          <button
                            type="button"
                            className={`dash-status dash-status--${statusTone(
                              invoice.status,
                            )} dash-status--clickable`}
                            onClick={(e) => {
                              e.stopPropagation();
                              const nextOpen = openRowStatusId !== invoice.id;
                              if (nextOpen) {
                                const rect = e.currentTarget.getBoundingClientRect();
                                const estimatedHeight = 230;
                                const spaceBelow = window.innerHeight - rect.bottom;
                                const openUp = spaceBelow < estimatedHeight && rect.top > spaceBelow;
                                const left = Math.min(
                                  Math.max(rect.left + rect.width / 2, 96),
                                  window.innerWidth - 96,
                                );
                                setOpenRowStatusPos({
                                  top: openUp ? rect.top - 6 : rect.bottom + 6,
                                  left,
                                  openUp,
                                });
                              }
                              setOpenRowStatusId(nextOpen ? invoice.id : null);
                            }}
                            title="Click to change status"
                            aria-label={`Change status for invoice ${invoice.invoiceNumber}`}
                          >
                            <span>{statusLabel(invoice.status)}</span>
                            <svg
                              className={`dash-status-pill-chevron ${openRowStatusId === invoice.id ? "is-open" : ""}`}
                              width="8"
                              height="5"
                              viewBox="0 0 8 5"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                d="M1 1l3 3 3-3"
                                stroke="currentColor"
                                strokeWidth="1.4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </button>
                        ) : (
                          <span
                            className={`dash-status dash-status--${statusTone(invoice.status)}`}
                            title={badgeTitle}
                          >
                            {statusLabel(invoice.status)}
                          </span>
                        )}

                        {canChangeStatus && openRowStatusId === invoice.id && openRowStatusPos &&
                          createPortal(
                            <div
                              ref={rowStatusMenuRef}
                              className={`dash-row-status-dropdown${openRowStatusPos.openUp ? " is-up" : ""}`}
                              style={{
                                top: `${openRowStatusPos.top}px`,
                                left: `${openRowStatusPos.left}px`,
                                transform: openRowStatusPos.openUp
                                  ? "translate(-50%, -100%)"
                                  : "translate(-50%, 0)",
                              }}
                              role="listbox"
                              aria-label="Change status"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span className="dash-row-status-title">
                                {invoice.status === "PAID" || invoice.status === "CANCELLED" ? "Status locked" : "Change status"}
                              </span>
                              {selectableInvoiceStatuses.map((st) => {
                                // A viewed invoice is still "Pending" to the user.
                                const isCurrent = statusTone(invoice.status) === statusTone(st);
                                return (
                                  <button
                                    type="button"
                                    key={st}
                                    role="option"
                                    aria-selected={isCurrent}
                                    disabled={!isCurrent && !canTransition(invoice.status, st)}
                                    className={`dash-row-status-item ${isCurrent ? "is-selected" : ""}`}
                                    onClick={() => handleStatusChange(invoice.id, st)}
                                  >
                                    <span className={`dash-status-dot dash-status-dot--${statusTone(st)}`} />
                                    <span className="dash-row-status-label">{statusLabel(st)}</span>
                                    {isCurrent && <span className="dash-status-check">✓</span>}
                                  </button>
                                );
                              })}
                            </div>,
                            document.body,
                          )}
                      </div>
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
                            const nextOpen = openMenuInvoiceId !== invoice.id;
                            if (nextOpen) {
                              setOpenMenuUpward(
                                shouldOpenUpward(
                                  e.currentTarget,
                                  invoice.status === "DRAFT" ? 245 : 175,
                                ),
                              );
                            }
                            setOpenMenuInvoiceId(nextOpen ? invoice.id : null);
                          }}
                        >
                          <img src="/figma/dashboard/kebab.svg" alt="" />
                        </button>

                        {openMenuInvoiceId === invoice.id && (
                          <div
                            className={`dash-row-dropdown${openMenuUpward ? " is-up" : ""}`}
                            role="menu"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {invoice.status === "DRAFT" && (
                              <button
                                type="button"
                                className="dash-dropdown-item"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuInvoiceId(null);
                                  router.push(`/create?id=${invoice.id}`);
                                }}
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <path d="M12 20h9" />
                                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                                </svg>
                                <span>Open Draft</span>
                              </button>
                            )}

                            {invoice.status === "DRAFT" && (
                              <button
                                type="button"
                                className="dash-dropdown-item"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuInvoiceId(null);
                                  router.push(`/create?id=${invoice.id}`);
                                }}
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <path d="M12 20h9" />
                                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                                </svg>
                                <span>Edit Invoice</span>
                              </button>
                            )}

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
                              onClick={() => {
                                setOpenMenuInvoiceId(null);
                                setSendInvoice(invoice);
                              }}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                              </svg>
                              <span>Send Invoice</span>
                            </button>

                            {invoice.status === "DRAFT" && (
                              <button
                                type="button"
                                className="dash-dropdown-item dash-dropdown-item--danger"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuInvoiceId(null);
                                  void handleStatusChange(invoice.id, "CANCELLED");
                                }}
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <circle cx="12" cy="12" r="9" />
                                  <path d="M15 9l-6 6M9 9l6 6" />
                                </svg>
                                <span>Cancel Invoice</span>
                              </button>
                            )}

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
                    );
                  })}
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

      {sendInvoice ? (
        <SendInvoiceModal
          invoice={sendInvoice}
          senderName={workspaceName || "Your business"}
          amount={amount(sendInvoice.balanceDue, sendInvoice.currency)}
          dueDate={date(sendInvoice.dueAt)}
          onClose={() => setSendInvoice(null)}
          onSent={(id) =>
            setInvoices((current) => current.map((item) => (item.id === id ? { ...item, status: "SENT" } : item)))
          }
        />
      ) : null}
    </div>
  );
}
