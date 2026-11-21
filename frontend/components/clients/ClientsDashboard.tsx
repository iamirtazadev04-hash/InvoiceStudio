"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./ClientsDashboard.module.css";
import { listClients, createClient, type BackendClient } from "../../lib/api/clients";
import { getAccessToken, logoutAuthUser } from "../../lib/auth/auth-api";
import { fetchUserProfile } from "../../lib/api/settings";
import { formatWorkspaceDisplay, formatOwnerName } from "../../lib/utils/workspace";
import UserAvatar from "../auth/UserAvatar";
import NotificationBell from "../notifications/NotificationBell";
import BrandLogo from "../ui/BrandLogo";

interface ClientRecord {
  id: string;
  name: string;
  email: string;
  initials: string;
  issueDate: string;
  dueDate: string;
  amount: number | null;
  status: string;
}

const EMPTY_CLIENTS: ClientRecord[] = [];

export default function ClientsDashboard() {
  const router = useRouter();

  const [workspaceName, setWorkspaceName] = useState("");
  const [userName, setUserName] = useState("");
  const [userPhotoURL, setUserPhotoURL] = useState<string>();
  const [userRole, setUserRole] = useState("");

  const [clients, setClients] = useState<ClientRecord[]>(EMPTY_CLIENTS);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "Active" | "Overdue">("ALL");
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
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

  // New Client Form State
  const [newClientName, setNewClientName] = useState("");
  const [newClientEmail, setNewClientEmail] = useState("");
  const [newClientAmount, setNewClientAmount] = useState("");

  function backendToRecord(bc: BackendClient): ClientRecord {
    const initials =
      bc.name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase() || "";
    const dateStr = bc.createdAt
      ? new Date(bc.createdAt).toLocaleDateString("en-US", {
          month: "short",
          day: "2-digit",
          year: "numeric",
        })
      : "";
    return {
      id: bc.id,
      name: bc.name,
      email: bc.email ?? "",
      initials,
      issueDate: dateStr,
      dueDate: "",
      amount: null,
      status: "",
    };
  }

  function localClientRecord(name: string, email: string, amount: number | null): ClientRecord {
    const initials =
      name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase() || "";
    return {
      id: `cl-${Date.now()}`,
      name,
      email,
      initials,
      issueDate: "",
      dueDate: "",
      amount,
      status: "",
    };
  }

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const profile = await fetchUserProfile();
        if (active && profile) {
          setUserName(profile.name || profile.email.split("@")[0]);
          setUserPhotoURL(profile.photoURL);
          setWorkspaceName(profile.organizationName ?? "");
          setUserRole(profile.organizationRole ?? "");
        }

        const token = getAccessToken();
        if (!token) return;
        const fetched = await listClients();
        if (active) {
          setClients(fetched.map(backendToRecord));
        }
      } catch {
        // clients could not be loaded
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const filteredClients = useMemo(() => {
    return clients.filter((client) => {
      const matchesSearch =
        client.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        client.email.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus =
        statusFilter === "ALL" || client.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [clients, searchQuery, statusFilter]);

  const totalBilled = clients.reduce((sum, client) => sum + (client.amount ?? 0), 0);

  async function handleAddClient(e: React.FormEvent) {
    e.preventDefault();
    if (!newClientName.trim()) return;

    setIsSaving(true);
    const parsedAmount = Number.parseFloat(newClientAmount);
    const amountVal = Number.isFinite(parsedAmount) ? parsedAmount : null;
    const clientEmail = newClientEmail.trim();

    try {
      const token = getAccessToken();
      if (token) {
        const saved = await createClient({
          name: newClientName.trim(),
          email: clientEmail || undefined,
        });
        const record = backendToRecord(saved);
        record.amount = amountVal;
        setClients((prev) => [record, ...prev]);
      } else {
        setClients((prev) => [
          localClientRecord(newClientName.trim(), clientEmail, amountVal),
          ...prev,
        ]);
      }

      setNewClientName("");
      setNewClientEmail("");
      setNewClientAmount("");
      setShowAddModal(false);
    } catch {
      setClients((prev) => [
        localClientRecord(newClientName.trim(), clientEmail, amountVal),
        ...prev,
      ]);
      setNewClientName("");
      setNewClientEmail("");
      setNewClientAmount("");
      setShowAddModal(false);
    } finally {
      setIsSaving(false);
    }
  }

  function handleExport() {
    const csvContent =
      "data:text/csv;charset=utf-8," +
      ["Client,Email,Issue Date,Due Date,Amount,Status"]
        .concat(
          clients.map(
            (c) =>
              `"${c.name}","${c.email}","${c.issueDate}","${c.dueDate}","$${(c.amount ?? 0).toFixed(2)}","${c.status}"`
          )
        )
        .join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "clients-directory.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  const workspaceInfo = useMemo(() => {
    return formatWorkspaceDisplay(workspaceName, userName);
  }, [workspaceName, userName]);

  return (
    <div className={`${styles.dashboard}${sidebarCollapsed ? ` ${styles.dashboardCollapsed}` : ""}`}>
      {/* Sidebar */}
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

          {/* Workspace Switcher */}
          <button type="button" className={styles.workspaceCard}>
            <span className={styles.workspaceAvatar}>
              {workspaceInfo.initials}
            </span>
            <div className={styles.workspaceCopy}>
              <small>WORKSPACE</small>
              <strong title={workspaceInfo.name}>{workspaceInfo.name}</strong>
            </div>
          </button>

          {/* Nav Groups */}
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

          {/* Quick Start Guide Card */}
          <div className={styles.quickGuideCard}>
            <img
              src="/figma/dashboard/quick-start.svg"
              alt=""
              className={styles.quickGuideIcon}
            />
            <h4>Quick start guide</h4>
            <p>Learn how to send your first invoice in a few minutes</p>
            <button
              type="button"
              className={styles.quickGuideBtn}
              onClick={() => router.push("/dashboard")}
            >
              <span>Open guide</span>
              <img className={styles.quickGuideBtnArrow} src="/figma/dashboard/arrow-right.svg" alt="" />
            </button>
          </div>
        </div>

        <div className={styles.sidebarBottom}>
          {/* Profile Row */}
          <div className={styles.profileRow}>
            <UserAvatar name={userName} photoURL={userPhotoURL} className={styles.profileAvatar} />
            <div className={styles.profileCopy}>
              <strong title={userName}>{formatOwnerName(userName)}</strong>
              <small>{userRole || "Owner"}</small>
            </div>
            <button
              type="button"
              className={styles.profileLogoutBtn}
              aria-label="Logout"
              title="Logout"
              onClick={async () => {
                await logoutAuthUser();
                router.replace("/login");
              }}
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

      {/* Main Container */}
      <main className={styles.main}>
        {/* Topbar */}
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
            <button
              type="button"
              className={styles.profileMenu}
              onClick={() => router.push("/login")}
            >
              <UserAvatar name={userName} photoURL={userPhotoURL} className={styles.profileMenuAvatar} />
              <span>{userName}</span>
              <img
                src="/figma/dashboard/chevron-down.svg"
                alt=""
                className={styles.chevronDownIcon}
              />
            </button>
          </div>
        </header>

        {/* Content Area */}
        <div className={styles.content}>
          {/* Page Header */}
          <div className={styles.pageHeader}>
            <div className={styles.titleArea}>
              <h1>Clients</h1>
              <p>Good relationships start with the details.</p>
            </div>
            <div className={styles.headerActions}>
              <button
                type="button"
                className={styles.btnImport}
                onClick={handleExport}
                title="Export / Import client records"
              >
                <img
                  src="/figma/dashboard/import.svg"
                  alt=""
                  width="15"
                  height="15"
                />
                <span>Import</span>
              </button>
              <button
                type="button"
                className={styles.btnAddClient}
                onClick={() => setShowAddModal(true)}
              >
                + Add Client
              </button>
            </div>
          </div>

          {/* 3 Metric Cards */}
          <div className={styles.metricsGrid}>
            <div className={styles.metricCard}>
              <div className={styles.metricTop}>
                <div className={styles.metricLabelWrap}>
                  <span className={styles.metricLabel}>Total clients</span>
                  <span className={styles.metricUnderline} />
                </div>
                <div className={styles.metricIconBadge}>
                  <img
                    src="/figma/dashboard/metric-clients.svg"
                    alt=""
                    width="14"
                    height="14"
                  />
                </div>
              </div>
              <div>
                <div className={styles.metricValue}>{clients.length}</div>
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
                  <img
                    src="/figma/dashboard/metric-receivables.svg"
                    alt=""
                    width="14"
                    height="14"
                  />
                </div>
              </div>
              <div>
                <div className={styles.metricValue}>${totalBilled.toFixed(2)}</div>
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
                  <img
                    src="/figma/dashboard/metric-pending.svg"
                    alt=""
                    width="14"
                    height="14"
                  />
                </div>
              </div>
              <div>
                <div className={styles.metricValue}>$0.00</div>
                <div className={styles.metricSubtext}>Pending and overdue balances</div>
              </div>
            </div>
          </div>

          {/* Clients Table Card */}
          <div className={styles.tableCard}>
            <div className={styles.tableToolbar}>
              <h2>Your Clients</h2>
              <div className={styles.tableControls}>
                <div className={styles.tableSearch}>
                  <img
                    src="/figma/dashboard/table-search.svg"
                    alt=""
                    width="14"
                    height="14"
                  />
                  <input
                    type="search"
                    placeholder="Search invoices..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                <div className={styles.filterSelectWrap}>
                  <img
                    src="/figma/dashboard/filter.svg"
                    alt=""
                    width="13"
                    height="13"
                  />
                  <span>
                    {statusFilter === "ALL" ? "All status" : statusFilter}
                  </span>
                  <img
                    src="/figma/dashboard/filter-chevron.svg"
                    alt=""
                    width="10"
                    height="10"
                  />
                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(
                        e.target.value as "ALL" | "Active" | "Overdue"
                      )
                    }
                  >
                    <option value="ALL">All status</option>
                    <option value="Active">Active</option>
                    <option value="Overdue">Overdue</option>
                  </select>
                </div>
              </div>
            </div>

            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th style={{ width: "26%" }}>CLIENT</th>
                    <th style={{ width: "18%" }}>ISSUE DATE</th>
                    <th style={{ width: "18%" }}>DUE DATE</th>
                    <th style={{ width: "16%" }}>AMOUNT</th>
                    <th style={{ width: "14%" }}>STATUS</th>
                    <th style={{ width: "8%", textAlign: "center" }} />
                  </tr>
                </thead>
                <tbody>
                  {filteredClients.map((client) => (
                    <tr key={client.id}>
                      <td>
                        <div className={styles.clientCell}>
                          <span className={styles.clientAvatar}>
                            {client.initials}
                          </span>
                          <div className={styles.clientInfo}>
                            <span className={styles.clientName}>
                              {client.name}
                            </span>
                            <span className={styles.clientEmail}>
                              {client.email}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={styles.dateText}>
                          {client.issueDate}
                        </span>
                      </td>
                      <td>
                        <span className={styles.dateText}>
                          {client.dueDate}
                        </span>
                      </td>
                      <td>
                        <span className={styles.amountText}>
                          {client.amount === null ? "—" : `$${client.amount.toFixed(2)}`}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`${styles.statusBadge} ${
                            client.status === "Active"
                              ? styles.statusActive
                              : client.status === "Overdue"
                                ? styles.statusOverdue
                                : styles.statusNeutral
                          }`}
                        >
                          {client.status || "—"}
                        </span>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <button
                          type="button"
                          className={styles.actionBtn}
                          aria-label="Options"
                        >
                          <img
                            src="/figma/dashboard/dots.svg"
                            alt=""
                            width="14"
                            height="14"
                          />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredClients.length === 0 && (
                    <tr>
                      <td colSpan={6} className={styles.emptyStateCell}>
                        {clients.length === 0 ? (
                          <div className={styles.emptyState}>
                            <strong>Abhi koi client nahi, pehla add karo</strong>
                            <button
                              type="button"
                              className={styles.btnAddClient}
                              onClick={() => setShowAddModal(true)}
                            >
                              Add Client
                            </button>
                          </div>
                        ) : (
                          <span>No clients found matching your filters.</span>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className={styles.tableFooter}>
              <button
                type="button"
                className={styles.exportBtn}
                onClick={handleExport}
              >
                Export client directory
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Add Client Modal */}
      {showAddModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.75)",
            backdropFilter: "blur(4px)",
            zIndex: 100,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
          onClick={() => setShowAddModal(false)}
        >
          <div
            style={{
              background: "#211f1c",
              border: "1px solid var(--dash-line)",
              borderRadius: "14px",
              padding: "28px",
              width: "min(460px, 100%)",
              color: "var(--dash-ink)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: "0 0 16px", fontSize: "18px" }}>
              Add New Client
            </h3>
            <form onSubmit={handleAddClient} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#aba196", marginBottom: "6px" }}>
                  Client Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Client name"
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                  style={{
                    width: "100%",
                    height: "40px",
                    background: "#171615",
                    border: "1px solid var(--dash-line)",
                    borderRadius: "8px",
                    padding: "0 12px",
                    color: "#fff",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#aba196", marginBottom: "6px" }}>
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="Email address"
                  value={newClientEmail}
                  onChange={(e) => setNewClientEmail(e.target.value)}
                  style={{
                    width: "100%",
                    height: "40px",
                    background: "#171615",
                    border: "1px solid var(--dash-line)",
                    borderRadius: "8px",
                    padding: "0 12px",
                    color: "#fff",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#aba196", marginBottom: "6px" }}>
                  Initial Amount ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={newClientAmount}
                  onChange={(e) => setNewClientAmount(e.target.value)}
                  style={{
                    width: "100%",
                    height: "40px",
                    background: "#171615",
                    border: "1px solid var(--dash-line)",
                    borderRadius: "8px",
                    padding: "0 12px",
                    color: "#fff",
                  }}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "12px" }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  style={{
                    height: "38px",
                    padding: "0 16px",
                    borderRadius: "8px",
                    border: "1px solid var(--dash-line)",
                    background: "transparent",
                    color: "#b8aea1",
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  style={{
                    height: "38px",
                    padding: "0 20px",
                    borderRadius: "9999px",
                    background: isSaving ? "#b8aea1" : "#e5d7c3",
                    color: "#171615",
                    border: "none",
                    fontWeight: 600,
                    cursor: isSaving ? "not-allowed" : "pointer",
                  }}
                >
                  {isSaving ? "Saving..." : "Save Client"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
