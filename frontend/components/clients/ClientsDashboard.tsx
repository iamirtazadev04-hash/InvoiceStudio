"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./ClientsDashboard.module.css";
import {
  createClient,
  deleteClient,
  fetchClientDirectory,
  updateClient,
  type ClientDirectorySummary,
  type ClientStatus,
  type ClientStatusFilter,
  type ClientSummary,
  type CreateClientInput,
} from "../../lib/api/clients";
import { getCachedAuthUser, restoreAuthSession } from "../../lib/auth/auth-api";
import { listInvoices, type InvoiceSummary } from "../../lib/api/invoices";
import { fetchUserProfile } from "../../lib/api/settings";
import { formatWorkspaceDisplay, formatOwnerName } from "../../lib/utils/workspace";
import UserAvatar from "../auth/UserAvatar";
import NotificationBell from "../notifications/NotificationBell";
import BrandLogo from "../ui/BrandLogo";
import AppProfileMenu from "../layout/AppProfileMenu";
import SignOutButton from "../layout/SignOutButton";

const PAGE_SIZE = 10;

interface ClientFormState {
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  currency: string;
  taxId: string;
  notes: string;
}

type ModalMode = "create" | "edit" | "view" | null;

const EMPTY_FORM: ClientFormState = {
  name: "",
  company: "",
  email: "",
  phone: "",
  address: "",
  currency: "USD",
  taxId: "",
  notes: "",
};

function initialsFor(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function statusClass(status: ClientStatus): string {
  if (status === "OVERDUE") return styles.statusOverdue;
  if (status === "ACTIVE") return styles.statusActive;
  return styles.statusNeutral;
}

function moneyValue(value: string | number | null | undefined): number {
  const parsed = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function timestamp(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function invoiceClientKey(invoice: InvoiceSummary): string {
  const email = invoice.clientEmail?.trim().toLowerCase();
  if (email) return `email:${email}`;
  const name = invoice.clientName?.trim().toLowerCase() || "unnamed";
  const company = invoice.clientCompany?.trim().toLowerCase() || "";
  return `name:${name}|company:${company}`;
}

function snapshotId(key: string): string {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `snapshot-${(hash >>> 0).toString(16)}`;
}

function clientsFromInvoices(invoices: InvoiceSummary[]): ClientSummary[] {
  const groups = new Map<string, InvoiceSummary[]>();
  for (const invoice of invoices) {
    if (!invoice.clientName?.trim()) continue;
    const key = invoiceClientKey(invoice);
    const group = groups.get(key) ?? [];
    group.push(invoice);
    groups.set(key, group);
  }

  return Array.from(groups.entries())
    .map(([key, group]) => {
      const first = group[0]!;
      const billed = group.filter((invoice) =>
        ["SENT", "VIEWED", "OVERDUE", "PAID"].includes(invoice.status),
      );
      const unpaid = group.filter((invoice) =>
        ["SENT", "VIEWED", "OVERDUE"].includes(invoice.status),
      );
      const overdue = group.filter((invoice) => {
        if (invoice.status === "OVERDUE") return true;
        if (invoice.status !== "SENT" && invoice.status !== "VIEWED") return false;
        return timestamp(invoice.dueAt) < Date.now();
      });
      const dates = group
        .map((invoice) => timestamp(invoice.issuedAt) || timestamp(invoice.createdAt))
        .filter((value) => value > 0);
      const latest = dates.length ? Math.max(...dates) : 0;
      const earliest = dates.length ? Math.min(...dates) : 0;

      return {
        id: snapshotId(key),
        organizationId: "",
        name: first.clientName,
        company: first.clientCompany ?? null,
        email: first.clientEmail ?? null,
        phone: first.clientPhone ?? null,
        address: first.clientAddress ?? null,
        currency: first.currency || "USD",
        taxId: null,
        notes: null,
        invoiceCount: group.length,
        totalBilled: Number(
          billed.reduce((total, invoice) => total + moneyValue(invoice.totalAmount), 0).toFixed(2),
        ),
        outstanding: Number(
          unpaid.reduce((total, invoice) => total + moneyValue(invoice.balanceDue), 0).toFixed(2),
        ),
        lastInvoiceAt: latest ? new Date(latest).toISOString() : null,
        status: (overdue.length ? "OVERDUE" : "ACTIVE") as ClientStatus,
        createdAt: earliest ? new Date(earliest).toISOString() : new Date().toISOString(),
        updatedAt: latest ? new Date(latest).toISOString() : new Date().toISOString(),
        isSnapshot: true,
      };
    })
    .sort((left, right) => left.name.localeCompare(right.name));
}

export default function ClientsDashboard() {
  const router = useRouter();

  const [workspaceName, setWorkspaceName] = useState("");
  const [userName, setUserName] = useState("");
  const [userPhotoURL, setUserPhotoURL] = useState<string | undefined>();
  useEffect(() => {
    const cached = getCachedAuthUser();
    if (!cached) return;
    if (cached.fullName) setUserName(cached.fullName);
    if (cached.photoURL) setUserPhotoURL(cached.photoURL);
  }, []);
  const [userRole, setUserRole] = useState("");

  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [summary, setSummary] = useState<ClientDirectorySummary | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ClientStatusFilter>("ALL");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [selectedClient, setSelectedClient] = useState<ClientSummary | null>(null);
  const [form, setForm] = useState<ClientFormState>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ClientSummary | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState("");

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

  useEffect(() => {
    try {
      setSidebarCollapsed(localStorage.getItem("invoicestudio_sidebar_collapsed") === "1");
    } catch {
      // ignore
    }
  }, []);

  function toggleSidebarCollapsed() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("invoicestudio_sidebar_collapsed", next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      try {
        const profile = await fetchUserProfile();
        if (!active || !profile) return;
        setUserName(profile.name || profile.email.split("@")[0]);
        setUserPhotoURL(profile.photoURL);
        setWorkspaceName(profile.organizationName ?? "");
        setUserRole(profile.organizationRole ?? "");
      } catch {
        // profile failures should not block the directory
      }
    }
    void loadProfile();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const loadClients = useCallback(
    async (signal?: AbortSignal) => {
      let aborted = false;
      setLoading(true);
      setLoadError("");
      setClients([]);
      try {
        const session = await restoreAuthSession().catch(() => null);
        if (!session?.accessToken) {
          setSummary(null);
          setTotal(0);
          setLoadError("Your session has expired. Please sign in again.");
          return;
        }

        const directory = await fetchClientDirectory(
          {
            search: debouncedSearch,
            status: statusFilter,
            page,
            pageSize: PAGE_SIZE,
          },
          signal,
        );

        let items = directory.items;
        let summary = directory.summary;
        let totalCount = directory.total;
        if (items.length === 0 && !debouncedSearch.trim() && statusFilter === "ALL") {
          const invoices = await listInvoices(signal).catch(() => []);
          const derived = clientsFromInvoices(invoices);
          if (derived.length > 0) {
            items = derived.slice(0, PAGE_SIZE);
            summary = {
              ...summary,
              totalClients: derived.length,
              totalBilled: Number(
                derived.reduce((sum, client) => sum + client.totalBilled, 0).toFixed(2),
              ),
              outstanding: Number(
                derived.reduce((sum, client) => sum + client.outstanding, 0).toFixed(2),
              ),
              overdueClients: derived.filter((client) => client.status === "OVERDUE").length,
            };
            totalCount = derived.length;
          }
        }

        setClients(items);
        setSummary(summary);
        setTotal(totalCount);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          aborted = true;
          return;
        }
        setClients([]);
        setSummary(null);
        setTotal(0);
        setLoadError(
          error instanceof Error ? error.message : "Could not load clients. Please retry.",
        );
      } finally {
        if (!aborted) setLoading(false);
      }
    },
    [debouncedSearch, statusFilter, page, retryKey],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadClients(controller.signal);
    return () => controller.abort();
  }, [loadClients]);

  useEffect(() => {
    const refresh = () => setRetryKey((key) => key + 1);
    window.addEventListener("invoice-data-changed", refresh);
    return () => {
      window.removeEventListener("invoice-data-changed", refresh);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const workspaceInfo = useMemo(
    () => formatWorkspaceDisplay(workspaceName, userName),
    [workspaceName, userName],
  );
  const currency = summary?.currency ?? "USD";

  function formatMoney(value: number): string {
    return `${currency} ${value.toFixed(2)}`;
  }

  function openCreateModal() {
    setSelectedClient(null);
    setForm({ ...EMPTY_FORM, currency });
    setFormErrors({});
    setFormError("");
    setModalMode("create");
  }

  function openClientModal(client: ClientSummary, mode: "edit" | "view") {
    setSelectedClient(client);
    setForm({
      name: client.name ?? "",
      company: client.company ?? "",
      email: client.email ?? "",
      phone: client.phone ?? "",
      address: client.address ?? "",
      currency: client.currency || currency,
      taxId: client.taxId ?? "",
      notes: client.notes ?? "",
    });
    setFormErrors({});
    setFormError("");
    setModalMode(mode);
  }

  function validateForm(): Record<string, string> {
    const errors: Record<string, string> = {};
    const name = form.name.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();
    const currencyCode = form.currency.trim().toUpperCase();

    if (!name) errors.name = "Client name is required.";
    else if (name.length > 255) errors.name = "Client name is too long.";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = "Enter a valid email address.";
    }
    if (email.length > 320) errors.email = "Email address is too long.";
    if (phone && !/^\+[1-9]\d{1,14}$/.test(phone)) {
      errors.phone = "Use international format, for example +14155552671.";
    }
    if (currencyCode && !/^[A-Z]{3}$/.test(currencyCode)) {
      errors.currency = "Use a three-letter currency code, for example USD.";
    }
    return errors;
  }

  async function submitClient() {
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    setFormErrors({});
    setFormError("");
    setIsSaving(true);

    const dto: CreateClientInput = {
      name: form.name.trim(),
      company: form.company.trim() || undefined,
      email: form.email.trim() || undefined,
      phone: form.phone.trim() || undefined,
      address: form.address.trim() || undefined,
      currency: form.currency.trim().toUpperCase() || undefined,
      taxId: form.taxId.trim() || undefined,
      notes: form.notes.trim() || undefined,
    };

    try {
      if (modalMode === "edit" && selectedClient) {
        await updateClient(selectedClient.id, dto);
        setToast("Client updated.");
      } else {
        await createClient(dto);
        setSearchQuery("");
        setDebouncedSearch("");
        setStatusFilter("ALL");
        setPage(1);
        setToast("Client added.");
      }
      setModalMode(null);
      setSelectedClient(null);
      setRetryKey((key) => key + 1);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Could not save the client. Please retry.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function handleFormSubmit(event: React.FormEvent) {
    event.preventDefault();
    void submitClient();
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleteError("");
    setIsDeleting(true);
    try {
      await deleteClient(deleteTarget.id);
      setDeleteTarget(null);
      setToast("Client deleted.");
      setRetryKey((key) => key + 1);
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : "Could not delete the client. Please retry.",
      );
    } finally {
      setIsDeleting(false);
    }
  }

  function handleExport() {
    if (loading || loadError || clients.length === 0) {
      setToast("No clients to export yet.");
      return;
    }
    const escape = (value: string | number | null | undefined) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;
    const header = [
      "Client",
      "Company",
      "Email",
      "Phone",
      "Address",
      "Currency",
      "Invoices",
      "Total Billed",
      "Outstanding",
      "Last Activity",
      "Status",
    ];
    const rows = clients.map((client) => [
      client.name,
      client.company,
      client.email,
      client.phone,
      client.address,
      client.currency,
      client.invoiceCount,
      client.totalBilled.toFixed(2),
      client.outstanding.toFixed(2),
      formatDate(client.lastInvoiceAt),
      client.status,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map(escape).join(","))
      .join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `clients-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setToast("Client directory exported.");
  }

  const readOnly = modalMode === "view";

  return (
    <div className={`${styles.dashboard}${sidebarCollapsed ? ` ${styles.dashboardCollapsed}` : ""}`}>
      <button
        className={`${styles.mobileScrim}${mobileNavigationOpen ? ` ${styles.mobileScrimOpen}` : ""}`}
        type="button"
        aria-label="Close workspace navigation"
        tabIndex={mobileNavigationOpen ? 0 : -1}
        onClick={() => setMobileNavigationOpen(false)}
      />
      <aside className={`${styles.sidebar}${mobileNavigationOpen ? ` ${styles.sidebarOpen}` : ""}`}>
        <div className={styles.sidebarMain}>
          <div className={styles.sidebarHeader}>
            <BrandLogo href="/dashboard" />
            <button
              type="button"
              className={styles.sidebarToggle}
              onClick={toggleSidebarCollapsed}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect width="18" height="18" x="3" y="3" rx="4" />
                <path d="M9 3v18" />
              </svg>
            </button>
          </div>

          <div className={styles.workspaceCard}>
            <span className={styles.workspaceAvatar}>{workspaceInfo.initials}</span>
            <div className={styles.workspaceCopy}>
              <small>WORKSPACE</small>
              <strong title={workspaceInfo.name}>{workspaceInfo.name}</strong>
            </div>
          </div>

          <div className={styles.navGroups}>
            <div className={styles.navGroup}>
              <div className={styles.navList}>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/dashboard" className={styles.navLink} title="Dashboard">
                  <img src="/figma/dashboard/nav-dashboard.svg" alt="" className={styles.navIcon} />
                  <span>Dashboard</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/create" className={styles.navLink} title="Create Invoice">
                  <img src="/figma/dashboard/nav-create.svg" alt="" className={styles.navIcon} />
                  <span>Create Invoice</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/clients" className={`${styles.navLink} ${styles.navLinkActive}`} title="Clients">
                  <img src="/figma/dashboard/nav-clients.svg" alt="" className={styles.navIcon} />
                  <span>Clients</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/templates" className={styles.navLink} title="Templates">
                  <img src="/figma/dashboard/nav-templates.svg" alt="" className={styles.navIcon} />
                  <span>Templates</span>
                </Link>
              </div>
            </div>
            <div className={styles.navGroup}>
              <div className={styles.navList}>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/settings" className={styles.navLink} title="Settings">
                  <img src="/figma/dashboard/nav-settings.svg" alt="" className={styles.navIcon} />
                  <span>Settings</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/help" className={styles.navLink} title="Help & Support">
                  <img src="/figma/dashboard/nav-help.svg" alt="" className={styles.navIcon} />
                  <span>Help &amp; Support</span>
                </Link>
              </div>
            </div>
          </div>

          <div className={styles.quickGuideCard}>
            <img src="/figma/dashboard/quick-start.svg" alt="" className={styles.quickGuideIcon} />
            <h4>Quick Start Guide</h4>
            <p>Learn how to send your first invoice in a few minutes</p>
            <button type="button" className={styles.quickGuideBtn} onClick={() => router.push("/dashboard")}>
              <span>Open guide</span>
              <svg className={styles.quickGuideBtnArrow} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14" />
                <path d="m13 6 6 6-6 6" />
              </svg>
            </button>
          </div>
        </div>

        <div className={styles.sidebarBottom}>
          <div className={styles.profileRow}>
            <UserAvatar name={userName} photoURL={userPhotoURL} className={styles.profileAvatar} />
            <div className={styles.profileCopy}>
              <strong title={userName}>{formatOwnerName(userName)}</strong>
              <small>{userRole || "Owner"}</small>
            </div>
            <SignOutButton className={styles.profileLogoutBtn} />
          </div>
        </div>
      </aside>

      <main className={styles.main}>
        <header className={styles.topbar}>
          <div className={styles.topbarActions}>
            <button
              type="button"
              className={styles.mobileMenu}
              aria-label={mobileNavigationOpen ? "Close workspace navigation" : "Open workspace navigation"}
              aria-expanded={mobileNavigationOpen}
              onClick={() => setMobileNavigationOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>
            <NotificationBell className={styles.bellBtn} iconClassName={styles.bellIcon} />
            <AppProfileMenu
              triggerClassName={styles.profileMenu}
              avatarClassName={styles.profileMenuAvatar}
              name={userName}
              photoURL={userPhotoURL}
            />
          </div>
        </header>

        <div className={styles.content}>
          <div className={styles.pageHeader}>
            <div className={styles.titleArea}>
              <h1>Clients</h1>
              <p>Good relationships start with the details.</p>
            </div>
            <div className={styles.headerActions}>
              <button type="button" className={styles.btnAddClient} onClick={openCreateModal}>
                + Add Client
              </button>
            </div>
          </div>

          <div className={styles.metricsGrid}>
            <div className={styles.metricCard}>
              <div className={styles.metricTop}>
                <div className={styles.metricLabelWrap}>
                  <span className={styles.metricLabel}>Total clients</span>
                  <span className={styles.metricUnderline} />
                </div>
                <div className={styles.metricIconBadge}>
                  <img src="/figma/dashboard/metric-clients.svg" alt="" width="14" height="14" />
                </div>
              </div>
              <div>
                <div className={styles.metricValue}>
                  {loading ? <span className={styles.metricSkeleton} /> : summary?.totalClients ?? 0}
                </div>
                <div className={styles.metricSubtext}>In your workspace</div>
              </div>
            </div>
            <div className={styles.metricCard}>
              <div className={styles.metricTop}>
                <div className={styles.metricLabelWrap}>
                  <span className={styles.metricLabel}>Total billed</span>
                  <span className={styles.metricUnderline} />
                </div>
                <div className={styles.metricIconBadge}>
                  <img src="/figma/dashboard/metric-receivables.svg" alt="" width="14" height="14" />
                </div>
              </div>
              <div>
                <div className={styles.metricValue}>
                  {loading ? <span className={styles.metricSkeleton} /> : formatMoney(summary?.totalBilled ?? 0)}
                </div>
                <div className={styles.metricSubtext}>Across your client portfolio</div>
              </div>
            </div>
            <div className={styles.metricCard}>
              <div className={styles.metricTop}>
                <div className={styles.metricLabelWrap}>
                  <span className={styles.metricLabel}>Outstanding</span>
                  <span className={styles.metricUnderline} />
                </div>
                <div className={styles.metricIconBadge}>
                  <img src="/figma/dashboard/metric-pending.svg" alt="" width="14" height="14" />
                </div>
              </div>
              <div>
                <div className={styles.metricValue}>
                  {loading ? <span className={styles.metricSkeleton} /> : formatMoney(summary?.outstanding ?? 0)}
                </div>
                <div className={styles.metricSubtext}>
                  {loading ? (
                    <span className={styles.metricSkeleton} />
                  ) : (
                    <>
                      {summary?.overdueClients ?? 0} overdue {summary?.overdueClients === 1 ? "client" : "clients"}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className={styles.tableCard}>
            <div className={styles.tableToolbar}>
              <h2>Your Clients</h2>
              <div className={styles.tableControls}>
                <div className={styles.tableSearch}>
                  <img src="/figma/dashboard/table-search.svg" alt="" width="14" height="14" />
                  <input
                    type="search"
                    placeholder="Search clients..."
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                  />
                </div>
                <div className={styles.filterSelectWrap}>
                  <img src="/figma/dashboard/filter.svg" alt="" width="13" height="13" />
                  <span>
                    {statusFilter === "ALL"
                      ? "All statuses"
                      : statusFilter === "NO_INVOICES"
                        ? "No invoices"
                        : statusFilter.charAt(0) + statusFilter.slice(1).toLowerCase()}
                  </span>
                  <img src="/figma/dashboard/filter-chevron.svg" alt="" width="10" height="10" />
                  <select
                    value={statusFilter}
                    onChange={(event) => {
                      setStatusFilter(event.target.value as ClientStatusFilter);
                      setPage(1);
                    }}
                  >
                    <option value="ALL">All statuses</option>
                    <option value="ACTIVE">Active</option>
                    <option value="OVERDUE">Overdue</option>
                    <option value="NO_INVOICES">No invoices</option>
                  </select>
                </div>
              </div>
            </div>

            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th style={{ width: "24%" }}>CLIENT</th>
                    <th style={{ width: "18%" }}>CONTACT</th>
                    <th style={{ width: "10%" }}>INVOICES</th>
                    <th style={{ width: "14%" }}>TOTAL BILLED</th>
                    <th style={{ width: "14%" }}>OUTSTANDING</th>
                    <th style={{ width: "12%" }}>LAST ACTIVITY</th>
                    <th style={{ width: "8%", textAlign: "center" }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className={styles.emptyStateCell}>Loading clients...</td>
                    </tr>
                  ) : loadError ? (
                    <tr>
                      <td colSpan={7} className={styles.emptyStateCell}>
                        <div className={styles.emptyState}>
                          <strong>{loadError}</strong>
                          <button type="button" className={styles.btnAddClient} onClick={() => setRetryKey((key) => key + 1)}>
                            Retry
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : clients.length === 0 ? (
                    <tr>
                      <td colSpan={7} className={styles.emptyStateCell}>
                        <div className={styles.emptyState}>
                          <strong>No clients found.</strong>
                          <button type="button" className={styles.btnAddClient} onClick={openCreateModal}>
                            Add Client
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    clients.map((client) => (
                      <tr key={client.id}>
                        <td>
                          <div className={styles.clientCell}>
                            <span className={styles.clientAvatar}>{initialsFor(client.name)}</span>
                            <div className={styles.clientInfo}>
                              <span className={styles.clientName}>{client.name}</span>
                              <span className={styles.clientEmail}>{client.company || "—"}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={styles.dateText}>{client.email || "—"}</span>
                          {client.phone ? <span className={styles.clientEmail}>{client.phone}</span> : null}
                        </td>
                        <td>
                          <span className={styles.amountText}>{client.invoiceCount}</span>
                        </td>
                        <td>
                          <span className={styles.amountText}>{formatMoney(client.totalBilled)}</span>
                        </td>
                        <td>
                          <span className={styles.amountText}>{formatMoney(client.outstanding)}</span>
                        </td>
                        <td>
                          <span className={styles.dateText}>{formatDate(client.lastInvoiceAt)}</span>
                          <span className={`${styles.statusBadge} ${statusClass(client.status)}`}>
                            {client.status === "NO_INVOICES" ? "No invoices" : client.status.charAt(0) + client.status.slice(1).toLowerCase()}
                          </span>
                        </td>
                        <td>
                          <div className={styles.rowActions}>
                            <button type="button" className={styles.linkBtn} onClick={() => openClientModal(client, "view")}>View</button>
                            {client.isSnapshot ? (
                              <span className={styles.clientEmail}>Invoice record</span>
                            ) : (
                              <>
                                <button type="button" className={styles.linkBtn} onClick={() => openClientModal(client, "edit")}>Edit</button>
                                <button type="button" className={styles.linkBtn} onClick={() => router.push(`/create?clientId=${client.id}`)}>Invoice</button>
                                <button type="button" className={styles.dangerBtn} onClick={() => { setDeleteTarget(client); setDeleteError(""); }}>Delete</button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className={styles.tableFooter}>
              <button type="button" className={styles.exportBtn} onClick={handleExport} disabled={loading || !!loadError || clients.length === 0}>
                Export client directory
              </button>
              <div className={styles.pagination}>
                <button type="button" className={styles.pageBtn} disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                  Previous
                </button>
                <span className={styles.pageLabel}>
                  {page} / {totalPages}
                </span>
                <button type="button" className={styles.pageBtn} disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {modalMode ? (
        <div className={styles.modalBackdrop} onClick={() => !isSaving && setModalMode(null)}>
          <div className={styles.modalCard} onClick={(event) => event.stopPropagation()}>
            <h3 className={styles.modalTitle}>
              {modalMode === "create" ? "Add New Client" : modalMode === "edit" ? "Edit Client" : "Client Details"}
            </h3>
            <form onSubmit={handleFormSubmit} className={styles.formGrid}>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-name">Client Name</label>
                <input id="client-name" className={styles.formInput} value={form.name} disabled={readOnly || isSaving} onChange={(event) => setForm({ ...form, name: event.target.value })} />
                {formErrors.name ? <span className={styles.fieldError}>{formErrors.name}</span> : null}
              </div>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-company">Company</label>
                <input id="client-company" className={styles.formInput} value={form.company} disabled={readOnly || isSaving} onChange={(event) => setForm({ ...form, company: event.target.value })} />
              </div>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-email">Email</label>
                <input id="client-email" type="email" className={styles.formInput} value={form.email} disabled={readOnly || isSaving} onChange={(event) => setForm({ ...form, email: event.target.value })} />
                {formErrors.email ? <span className={styles.fieldError}>{formErrors.email}</span> : null}
              </div>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-phone">Phone</label>
                <input id="client-phone" className={styles.formInput} placeholder="+14155552671" value={form.phone} disabled={readOnly || isSaving} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
                {formErrors.phone ? <span className={styles.fieldError}>{formErrors.phone}</span> : null}
              </div>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-address">Address</label>
                <input id="client-address" className={styles.formInput} value={form.address} disabled={readOnly || isSaving} onChange={(event) => setForm({ ...form, address: event.target.value })} />
              </div>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-currency">Currency</label>
                <input id="client-currency" className={styles.formInput} placeholder="USD" value={form.currency} disabled={readOnly || isSaving} onChange={(event) => setForm({ ...form, currency: event.target.value })} />
                {formErrors.currency ? <span className={styles.fieldError}>{formErrors.currency}</span> : null}
              </div>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-tax">Tax ID</label>
                <input id="client-tax" className={styles.formInput} value={form.taxId} disabled={readOnly || isSaving} onChange={(event) => setForm({ ...form, taxId: event.target.value })} />
              </div>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-notes">Notes</label>
                <textarea id="client-notes" className={styles.formTextarea} value={form.notes} disabled={readOnly || isSaving} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
              </div>
              {formError ? (
                <div className={styles.formError} role="alert">
                  <span>{formError}</span>
                  <button type="button" className={styles.linkBtn} onClick={() => void submitClient()}>Retry</button>
                </div>
              ) : null}
              <div className={styles.modalActions}>
                <button type="button" className={styles.btnSecondary} onClick={() => setModalMode(null)} disabled={isSaving}>
                  {readOnly ? "Close" : "Cancel"}
                </button>
                {!readOnly ? (
                  <button type="submit" className={styles.btnAddClient} disabled={isSaving}>
                    {isSaving ? "Saving..." : modalMode === "edit" ? "Save Changes" : "Save Client"}
                  </button>
                ) : null}
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {deleteTarget ? (
        <div className={styles.modalBackdrop} onClick={() => !isDeleting && setDeleteTarget(null)}>
          <div className={styles.modalCard} onClick={(event) => event.stopPropagation()}>
            <h3 className={styles.modalTitle}>Delete client?</h3>
            <p className={styles.notice}>
              {deleteTarget.name} will be archived. Existing invoices will remain.
            </p>
            {deleteError ? (
              <div className={styles.formError} role="alert">
                <span>{deleteError}</span>
                <button type="button" className={styles.linkBtn} onClick={() => void handleDelete()}>Retry</button>
              </div>
            ) : null}
            <div className={styles.modalActions}>
              <button type="button" className={styles.btnSecondary} onClick={() => setDeleteTarget(null)} disabled={isDeleting}>Cancel</button>
              <button type="button" className={styles.dangerBtnSolid} onClick={() => void handleDelete()} disabled={isDeleting}>
                {isDeleting ? "Deleting..." : "Delete Client"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? <div className={styles.toast} role="status">{toast}</div> : null}
    </div>
  );
}
