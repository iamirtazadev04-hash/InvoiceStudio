"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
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
import NotificationBell from "../notifications/NotificationBell";
import { useWorkspaceSidebarState } from "../layout/WorkspaceSidebarState";
import AppProfileMenu from "../layout/AppProfileMenu";
import { Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/ToastProvider";
import { useConfirmation } from "../ui/ConfirmationProvider";
import { formatWorkspaceDisplay } from "../../lib/utils/workspace";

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
  if (status === "NO_INVOICES") return styles.statusInactive;
  return styles.statusActive;
}

function statusLabel(status: ClientStatus): string {
  return status === "NO_INVOICES" ? "Inactive" : "Active";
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

function formatMoney(value: number, code: string): string {
  const currencyCode = code || "USD";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currencyCode,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currencyCode} ${value.toFixed(2)}`;
  }
}

function lastActivityAt(client: ClientSummary): string | null {
  const candidates = [client.lastInvoiceAt, client.updatedAt].filter(
    (value): value is string => Boolean(value),
  );
  if (candidates.length === 0) return null;
  return candidates.reduce((latest, value) =>
    timestamp(value) > timestamp(latest) ? value : latest,
  );
}

function clientMeta(client: ClientSummary): string {
  const email = client.email?.trim() ?? "";
  const company = client.company?.trim() ?? "";
  return [email, company].filter(Boolean).join(" · ");
}

function outstandingAmount(client: ClientSummary): number {
  return Math.min(moneyValue(client.outstanding), moneyValue(client.totalBilled));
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

  const [isDeleting, setIsDeleting] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number; maxHeight: number } | null>(null);
  const rowMenuRef = useRef<HTMLDivElement | null>(null);
  const showToast = useToast();
  const confirm = useConfirmation();

  const { isMobileOpen: mobileNavigationOpen, toggleMobileOpen: toggleMobileNavigation } = useWorkspaceSidebarState();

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
    function closeOnOutsidePointer(event: PointerEvent) {
      const target = event.target as HTMLElement | null;
      if (!target?.closest("[data-client-menu], [data-client-menu-popup]")) {
        setOpenMenuId(null);
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenMenuId(null);
    }
    window.addEventListener("pointerdown", closeOnOutsidePointer);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("pointerdown", closeOnOutsidePointer);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  useEffect(() => {
    if (!openMenuId) return;
    const updatePosition = (event?: Event) => {
      const eventTarget = event?.target;
      if (eventTarget instanceof Node && rowMenuRef.current?.contains(eventTarget)) return;
      const button = document.querySelector<HTMLElement>(`[data-client-menu-id="${openMenuId}"]`);
      if (!button) {
        setOpenMenuId(null);
        return;
      }
      const rect = button.getBoundingClientRect();
      const maxHeight = Math.min(160, window.innerHeight - 16);
      const gap = 6;
      const roomBelow = window.innerHeight - rect.bottom - gap - 8;
      const top = roomBelow >= Math.min(160, maxHeight)
        ? rect.bottom + gap
        : Math.max(8, rect.top - gap - maxHeight);
      const width = 198;
      const left = Math.min(Math.max(8, rect.right - width), window.innerWidth - width - 8);
      setMenuPosition({ top, left, maxHeight });
    };
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [openMenuId]);

  useEffect(() => {
    if (!openMenuId || !menuPosition) return;
    const frame = window.requestAnimationFrame(() => {
      const button = document.querySelector<HTMLElement>(`[data-client-menu-id="${openMenuId}"]`);
      const menu = rowMenuRef.current;
      if (!button || !menu) return;
      const buttonRect = button.getBoundingClientRect();
      const menuRect = menu.getBoundingClientRect();
      const scale = menu.offsetWidth > 0 ? menuRect.width / menu.offsetWidth : 1;
      if (!scale) return;
      const correction = (buttonRect.right - menuRect.right) / scale;
      if (Math.abs(correction) > 0.5) {
        setMenuPosition((current) => current
          ? { ...current, left: Math.max(8, current.left + correction) }
          : current);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [openMenuId, menuPosition]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const currency = summary?.currency ?? "USD";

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
    else if (name.length < 2) errors.name = "Name must be at least 2 characters.";
    else if (!/\p{L}/u.test(name)) errors.name = "Name must include at least one letter.";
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

  /** Reports a field when the user leaves it; empty fields wait for Save. */
  function checkField(field: "name" | "email" | "phone" | "currency") {
    if (!form[field].trim()) return;
    const problem = validateForm()[field];
    setFormErrors((current) => ({ ...current, [field]: problem ?? "" }));
  }

  function setClientField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setFormErrors((current) => ({ ...current, [field]: "" }));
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
        showToast("Client updated successfully.", { type: "success", duration: 3500 });
      } else {
        await createClient(dto);
        setSearchQuery("");
        setDebouncedSearch("");
        setStatusFilter("ALL");
        setPage(1);
        showToast("Client created successfully.", { type: "success", duration: 3500 });
      }
      setModalMode(null);
      setSelectedClient(null);
      setRetryKey((key) => key + 1);
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : "Could not save the client. Please retry.";
      setFormError(message);
      showToast(message, { type: "error", duration: 3500 });
    } finally {
      setIsSaving(false);
    }
  }

  function handleFormSubmit(event: React.FormEvent) {
    event.preventDefault();
    void submitClient();
  }

  async function openDestructiveDialog(client: ClientSummary, action: "archive" | "delete") {
    setOpenMenuId(null);
    const isArchive = action === "archive";
    if (!await confirm({
      title: isArchive ? "Archive client?" : "Delete client?",
      message: isArchive
        ? `${client.name} will be archived and hidden from the directory. Existing invoices will remain.`
        : `${client.name} will be deleted. Existing invoices will remain.`,
      confirmLabel: isArchive ? "Archive client" : "Delete client",
      tone: "danger",
    })) return;
    await handleDelete(client, action);
  }

  function handleSendStatement(client: ClientSummary) {
    setOpenMenuId(null);
    const recipient = client.email?.trim() ?? "";
    if (!recipient) {
      showToast("Add an email address before sending a statement.", {
        type: "warning",
        duration: 3500,
      });
      return;
    }
    const subject = `Account statement for ${client.name}`;
    const body = [
      `Hello ${client.name},`,
      "",
      `Total billed: ${formatMoney(client.totalBilled, currency)}`,
      `Outstanding: ${formatMoney(outstandingAmount(client), currency)}`,
      "",
      "Please let us know if you have any questions.",
    ].join("\n");
    window.location.href = `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function handleRecordPayment(client: ClientSummary) {
    setOpenMenuId(null);
    router.push(`/invoices?clientId=${encodeURIComponent(client.id)}`);
  }

  async function handleDelete(client: ClientSummary, action: "archive" | "delete") {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteClient(client.id);
      showToast(
        action === "archive"
          ? "Client archived successfully."
          : "Client deleted successfully.",
        { type: "success", duration: 3500 },
      );
      setRetryKey((key) => key + 1);
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : `Could not ${action} the client. Please retry.`;
      showToast(message, { type: "error", duration: 3500 });
    } finally {
      setIsDeleting(false);
    }
  }

  function handleExport() {
    if (loading || loadError || clients.length === 0) {
      showToast("There are no clients to export yet.", {
        type: "warning",
        duration: 3500,
      });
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
      formatDate(lastActivityAt(client)),
      statusLabel(client.status),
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
    showToast("Client directory exported successfully.", {
      type: "success",
      duration: 3500,
    });
  }

  const readOnly = modalMode === "view";

  return (
    <div className={`${styles.dashboard} app-workspace-pane`}>
      <main className={styles.main}>
        <header className="dash-topbar">
          <label className="dash-global-search">
            <img src="/figma/dashboard/table-search.svg" alt="" />
            <input
              type="search"
              placeholder="Search all invoices and clients..."
              aria-label="Search all invoices and clients"
            />
          </label>
          <div className="dash-topbar-actions">
            <button
              type="button"
              className="dash-mobile-menu"
              aria-label={mobileNavigationOpen ? "Close workspace navigation" : "Open workspace navigation"}
              aria-expanded={mobileNavigationOpen}
              onClick={toggleMobileNavigation}
            >
              <span />
              <span />
              <span />
            </button>
            <NotificationBell className="dash-notification" />
            <AppProfileMenu
              triggerClassName="dash-account"
              avatarClassName="dash-account-avatar"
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
                  {loading ? <span className={styles.metricSkeleton} /> : formatMoney(summary?.totalBilled ?? 0, currency)}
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
                  {loading ? <span className={styles.metricSkeleton} /> : (
                    <span className={moneyValue(summary?.outstanding) > 0
                      ? (moneyValue(summary?.overdueClients) > 0 ? styles.outstandingOverdue : styles.outstandingPositive)
                      : styles.outstandingZero}>
                      {formatMoney(summary?.outstanding ?? 0, currency)}
                    </span>
                  )}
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
                      ? "All"
                      : statusFilter === "ACTIVE"
                        ? "Active"
                        : "Inactive"}
                  </span>
                  <img src="/figma/dashboard/filter-chevron.svg" alt="" width="10" height="10" />
                  <select
                    value={statusFilter}
                    onChange={(event) => {
                      setStatusFilter(event.target.value as ClientStatusFilter);
                      setPage(1);
                    }}
                  >
                    <option value="ALL">All</option>
                    <option value="ACTIVE">Active</option>
                    <option value="NO_INVOICES">Inactive</option>
                  </select>
                </div>
              </div>
            </div>

            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th className={styles.leftCell} style={{ width: "28%" }}>CLIENT</th>
                    <th className={`${styles.centerCell} ${styles.tabularCell}`} style={{ width: "10%" }}>INVOICES</th>
                    <th className={`${styles.rightCell} ${styles.tabularCell}`} style={{ width: "15%" }}>TOTAL BILLED</th>
                    <th className={`${styles.rightCell} ${styles.tabularCell}`} style={{ width: "15%" }}>OUTSTANDING</th>
                    <th className={styles.leftCell} style={{ width: "15%" }}>LAST ACTIVITY</th>
                    <th className={styles.centerCell} style={{ width: "10%" }}>STATUS</th>
                    <th className={styles.centerCell} style={{ width: "7%" }}>MENU</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    Array.from({ length: 5 }, (_, idx) => (
                      <tr key={`client-skeleton-${idx}`} aria-hidden="true">
                        <td className={styles.leftCell}>
                          <div className={styles.clientCell}>
                            <Skeleton width={34} height={34} radius={7} />
                            <div className={styles.clientInfo}>
                              <Skeleton width={120} height={13} />
                              <Skeleton width={150} height={11} />
                            </div>
                          </div>
                        </td>
                        <td className={`${styles.centerCell} ${styles.tabularCell}`}>
                          <Skeleton width={26} height={14} />
                        </td>
                        <td className={`${styles.rightCell} ${styles.tabularCell}`}>
                          <Skeleton width={76} height={14} />
                        </td>
                        <td className={`${styles.rightCell} ${styles.tabularCell}`}>
                          <Skeleton width={72} height={14} />
                        </td>
                        <td className={styles.leftCell}>
                          <Skeleton width={82} height={13} />
                        </td>
                        <td className={styles.centerCell}>
                          <Skeleton width={64} height={24} radius={999} />
                        </td>
                        <td className={styles.centerCell}>
                          <Skeleton width={22} height={18} radius={6} />
                        </td>
                      </tr>
                    ))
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
                          <strong>No clients found</strong>
                          <button type="button" className={styles.btnAddClient} onClick={openCreateModal}>
                            Add Client
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    clients.map((client) => (
                      <tr key={client.id} className={styles.dataRow}>
                        <td className={styles.leftCell}>
                          <div className={styles.clientCell}>
                            <span className={styles.clientAvatar}>{initialsFor(client.name)}</span>
                            <div className={styles.clientInfo}>
                              <span className={styles.clientName}>{client.name}</span>
                              <span className={styles.clientEmail}>{clientMeta(client)}</span>
                            </div>
                          </div>
                        </td>
                        <td className={`${styles.centerCell} ${styles.tabularCell}`}>
                          <span className={styles.amountText}>{client.invoiceCount}</span>
                        </td>
                        <td className={`${styles.rightCell} ${styles.tabularCell}`}>
                          <span className={styles.amountText}>{formatMoney(client.totalBilled, currency)}</span>
                        </td>
                        <td className={`${styles.rightCell} ${styles.tabularCell}`}>
                          <span className={`${styles.amountText} ${outstandingAmount(client) > 0
                            ? (client.status === "OVERDUE" ? styles.outstandingOverdue : styles.outstandingPositive)
                            : styles.outstandingZero}`}>
                            {formatMoney(outstandingAmount(client), currency)}
                          </span>
                        </td>
                        <td className={styles.leftCell}>
                          <span className={styles.dateText}>{formatDate(lastActivityAt(client))}</span>
                        </td>
                        <td className={styles.centerCell}>
                          <span className={`${styles.statusBadge} ${statusClass(client.status)}`}>
                            {statusLabel(client.status)}
                          </span>
                        </td>
                        <td className={styles.centerCell}>
                          <div className={styles.rowMenuWrap} data-client-menu>
                            <button
                              type="button"
                              className={styles.menuBtn}
                              aria-label={`More actions for ${client.name}`}
                              aria-haspopup="menu"
                              aria-expanded={openMenuId === client.id}
                              data-client-menu-id={client.id}
                              onClick={(event) => {
                                if (openMenuId === client.id) {
                                  setOpenMenuId(null);
                                  return;
                                }
                                const rect = event.currentTarget.getBoundingClientRect();
                                const maxHeight = Math.min(160, window.innerHeight - 16);
                                const roomBelow = window.innerHeight - rect.bottom - 14;
                                const top = roomBelow >= maxHeight
                                  ? rect.bottom + 6
                                  : Math.max(8, rect.top - 6 - maxHeight);
                                const width = 198;
                                setMenuPosition({
                                  top,
                                  left: Math.min(Math.max(8, rect.right - width), window.innerWidth - width - 8),
                                  maxHeight,
                                });
                                setOpenMenuId(client.id);
                              }}
                            >
                              ⋯
                            </button>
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
          <div className={styles.modalCard} role="dialog" aria-modal="true" aria-labelledby="client-modal-title" onClick={(event) => event.stopPropagation()}>
            <h3 id="client-modal-title" className={styles.modalTitle}>
              {modalMode === "create" ? "Add New Client" : modalMode === "edit" ? "Edit Client" : "Client Details"}
            </h3>
            <form onSubmit={handleFormSubmit} className={styles.formGrid}>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-name">Client Name</label>
                <input id="client-name" className={styles.formInput} value={form.name} disabled={readOnly || isSaving} maxLength={255} aria-invalid={Boolean(formErrors.name)} onBlur={() => checkField("name")} onChange={(event) => setClientField("name", event.target.value)} />
                {formErrors.name ? <span className={styles.fieldError}>{formErrors.name}</span> : null}
              </div>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-company">Company</label>
                <input id="client-company" className={styles.formInput} value={form.company} disabled={readOnly || isSaving} maxLength={255} onChange={(event) => setClientField("company", event.target.value)} />
              </div>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-email">Email</label>
                <input id="client-email" type="email" className={styles.formInput} value={form.email} disabled={readOnly || isSaving} maxLength={320} aria-invalid={Boolean(formErrors.email)} onBlur={() => checkField("email")} onChange={(event) => setClientField("email", event.target.value)} />
                {formErrors.email ? <span className={styles.fieldError}>{formErrors.email}</span> : null}
              </div>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-phone">Phone</label>
                <input id="client-phone" className={styles.formInput} placeholder="+14155552671" value={form.phone} disabled={readOnly || isSaving} type="tel" inputMode="tel" maxLength={16} aria-invalid={Boolean(formErrors.phone)} onBlur={() => checkField("phone")} onChange={(event) => setClientField("phone", event.target.value.replace(/(?!^\+)\D/g, ""))} />
                {formErrors.phone ? <span className={styles.fieldError}>{formErrors.phone}</span> : null}
              </div>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-address">Address</label>
                <input id="client-address" className={styles.formInput} value={form.address} disabled={readOnly || isSaving} maxLength={4000} onChange={(event) => setClientField("address", event.target.value)} />
              </div>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-currency">Currency</label>
                <input id="client-currency" className={styles.formInput} placeholder="USD" value={form.currency} disabled={readOnly || isSaving} maxLength={3} aria-invalid={Boolean(formErrors.currency)} onBlur={() => checkField("currency")} onChange={(event) => setClientField("currency", event.target.value.replace(/[^a-z]/gi, "").toUpperCase())} />
                {formErrors.currency ? <span className={styles.fieldError}>{formErrors.currency}</span> : null}
              </div>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-tax">Tax ID</label>
                <input id="client-tax" className={styles.formInput} value={form.taxId} disabled={readOnly || isSaving} maxLength={100} onChange={(event) => setClientField("taxId", event.target.value)} />
              </div>
              <div className={styles.formField}>
                <label className={styles.formLabel} htmlFor="client-notes">Notes</label>
                <textarea id="client-notes" className={styles.formTextarea} value={form.notes} disabled={readOnly || isSaving} maxLength={4000} onChange={(event) => setClientField("notes", event.target.value)} />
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

      {openMenuId && menuPosition && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={rowMenuRef}
              className={styles.rowMenu}
              role="menu"
              data-client-menu-popup
              style={{ top: menuPosition.top, left: menuPosition.left, maxHeight: menuPosition.maxHeight }}
            >
              {(() => {
                const client = clients.find((item) => item.id === openMenuId);
                if (!client) return null;
                return (
                  <>
                    <button type="button" role="menuitem" className={styles.rowMenuItem} onClick={() => { setOpenMenuId(null); openClientModal(client, "view"); }}>View</button>
                    <button type="button" role="menuitem" className={styles.rowMenuItem} disabled={client.isSnapshot} onClick={() => { setOpenMenuId(null); router.push(`/create?clientId=${encodeURIComponent(client.id)}`); }}>New Invoice</button>
                    <button type="button" role="menuitem" className={styles.rowMenuItem} disabled={client.isSnapshot} onClick={() => { setOpenMenuId(null); openClientModal(client, "edit"); }}>Edit</button>
                    <button type="button" role="menuitem" className={styles.rowMenuItem} disabled={!client.email?.trim()} onClick={() => handleSendStatement(client)}>Send Statement</button>
                    <button type="button" role="menuitem" className={styles.rowMenuItem} disabled={client.isSnapshot} onClick={() => handleRecordPayment(client)}>Record Payment</button>
                    <button type="button" role="menuitem" className={styles.rowMenuItem} disabled={client.isSnapshot} onClick={() => openDestructiveDialog(client, "archive")}>Archive/Restore</button>
                    <button
                      type="button"
                      role="menuitem"
                      className={`${styles.rowMenuItem} ${styles.rowMenuDanger}`}
                      disabled={client.isSnapshot || client.invoiceCount !== 0}
                      title={client.invoiceCount === 0 ? "Delete client" : "Clients with invoices cannot be deleted"}
                      onClick={() => openDestructiveDialog(client, "delete")}
                    >
                      Delete
                    </button>
                  </>
                );
              })()}
            </div>,
            document.body,
          )
        : null}

    </div>
  );
}
