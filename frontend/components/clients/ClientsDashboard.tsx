"use client";

import { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./ClientsDashboard.module.css";
import { listClients, createClient, type BackendClient } from "../../lib/api/clients";
import { getAccessToken } from "../../lib/auth/auth-api";

interface ClientRecord {
  id: string;
  name: string;
  email: string;
  initials: string;
  issueDate: string;
  dueDate: string;
  amount: number;
  status: "Active" | "Overdue";
}

const INITIAL_CLIENTS: ClientRecord[] = [
  {
    id: "cl-1",
    name: "Olivia Rhye",
    email: "olivia@rhye.design",
    initials: "OR",
    issueDate: "Nov 01, 2026",
    dueDate: "Nov 14, 2026",
    amount: 860.0,
    status: "Active",
  },
  {
    id: "cl-2",
    name: "Apex Consulting",
    email: "accounts@apex.io",
    initials: "AC",
    issueDate: "Oct 18, 2026",
    dueDate: "Oct 22, 2026",
    amount: 1200.0,
    status: "Overdue",
  },
  {
    id: "cl-3",
    name: "Studio Terracotta",
    email: "hello@studiot.co",
    initials: "ST",
    issueDate: "Oct 16, 2026",
    dueDate: "Oct 20, 2026",
    amount: 3750.0,
    status: "Active",
  },
  {
    id: "cl-4",
    name: "Brightside Media",
    email: "billing@brightside.media",
    initials: "BM",
    issueDate: "Oct 14, 2026",
    dueDate: "Oct 18, 2026",
    amount: 980.0,
    status: "Active",
  },
  {
    id: "cl-5",
    name: "Olivia Rhye",
    email: "olivia@rhye.design",
    initials: "OR",
    issueDate: "Oct 09, 2026",
    dueDate: "Oct 14, 2026",
    amount: 900.0,
    status: "Active",
  },
];

export default function ClientsDashboard() {
  const router = useRouter();
  const searchInputId = useId();

  const workspaceName = "Jackson Studio";
  const userName = "John Jackson";
  const userRole = "Workspace Admin";

  const [clients, setClients] = useState<ClientRecord[]>(INITIAL_CLIENTS);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "Active" | "Overdue">("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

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
        .toUpperCase() || "CL";
    const dateStr = bc.createdAt
      ? new Date(bc.createdAt).toLocaleDateString("en-US", {
          month: "short",
          day: "2-digit",
          year: "numeric",
        })
      : "Nov 07, 2026";
    return {
      id: bc.id,
      name: bc.name,
      email: bc.email ?? `${bc.name.toLowerCase().replace(/\s+/g, "")}@example.com`,
      initials,
      issueDate: dateStr,
      dueDate: "Nov 21, 2026",
      amount: 1200.0,
      status: "Active",
    };
  }

  // Fetch real clients from backend on mount
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const token = getAccessToken();
        if (!token) return;
        const fetched = await listClients();
        if (active && fetched.length > 0) {
          const records = fetched.map(backendToRecord);
          // Combine fetched records with initial ones without duplicate names
          const existingNames = new Set(records.map((r) => r.name.toLowerCase()));
          const extra = INITIAL_CLIENTS.filter(
            (c) => !existingNames.has(c.name.toLowerCase())
          );
          setClients([...records, ...extra]);
        }
      } catch {
        // preserve existing mock data on offline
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

  async function handleAddClient(e: React.FormEvent) {
    e.preventDefault();
    if (!newClientName.trim()) return;

    setIsSaving(true);
    const amountVal = parseFloat(newClientAmount) || 500.0;

    try {
      const token = getAccessToken();
      if (token) {
        const saved = await createClient({
          name: newClientName.trim(),
          email: newClientEmail.trim() || undefined,
        });
        const record = backendToRecord(saved);
        record.amount = amountVal;
        setClients((prev) => [record, ...prev]);
      } else {
        const initials = newClientName
          .trim()
          .split(" ")
          .map((n) => n[0])
          .slice(0, 2)
          .join("")
          .toUpperCase() || "CL";

        const newRecord: ClientRecord = {
          id: `cl-${Date.now()}`,
          name: newClientName.trim(),
          email:
            newClientEmail.trim() ||
            `${newClientName.toLowerCase().replace(/\s+/g, "")}@example.com`,
          initials,
          issueDate: "Nov 07, 2026",
          dueDate: "Nov 21, 2026",
          amount: amountVal,
          status: "Active",
        };
        setClients((prev) => [newRecord, ...prev]);
      }

      setNewClientName("");
      setNewClientEmail("");
      setNewClientAmount("");
      setShowAddModal(false);
    } catch {
      // Fallback: save to local state if backend call fails
      const initials = newClientName
        .trim()
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase() || "CL";

      const newRecord: ClientRecord = {
        id: `cl-${Date.now()}`,
        name: newClientName.trim(),
        email:
          newClientEmail.trim() ||
          `${newClientName.toLowerCase().replace(/\s+/g, "")}@example.com`,
        initials,
        issueDate: "Nov 07, 2026",
        dueDate: "Nov 21, 2026",
        amount: amountVal,
        status: "Active",
      };
      setClients((prev) => [newRecord, ...prev]);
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
              `"${c.name}","${c.email}","${c.issueDate}","${c.dueDate}","$${c.amount.toFixed(2)}","${c.status}"`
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

  return (
    <div className={styles.dashboard}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarMain}>
          <Link href="/dashboard" className={styles.brandLogo}>
            Logo
          </Link>

          {/* Workspace Switcher */}
          <button type="button" className={styles.workspaceCard}>
            <span className={styles.workspaceAvatar}>JS</span>
            <div className={styles.workspaceCopy}>
              <small>WORKSPACE</small>
              <strong>{workspaceName}</strong>
            </div>
            <span className={styles.chevronUpDown} aria-hidden="true">
              ▾
            </span>
          </button>

          {/* Nav Groups */}
          <div className={styles.navGroups}>
            <div className={styles.navGroup}>
              <p className={styles.navHeading}>DASHBOARD</p>
              <div className={styles.navList}>
                <Link href="/dashboard" className={styles.navLink}>
                  <img
                    src="/figma/dashboard/nav-invoices.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Overview</span>
                </Link>
                <Link href="/dashboard" className={styles.navLink}>
                  <img
                    src="/figma/dashboard/nav-invoices.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Invoices</span>
                  <span className={styles.navBadge}>12</span>
                </Link>
                <Link href="/create" className={styles.navLink}>
                  <img
                    src="/figma/dashboard/nav-create.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Create Invoice</span>
                </Link>
                <Link
                  href="/clients"
                  className={`${styles.navLink} ${styles.navLinkActive}`}
                >
                  <img
                    src="/figma/dashboard/nav-clients.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Clients</span>
                </Link>
                <Link href="/templates" className={styles.navLink}>
                  <img
                    src="/figma/dashboard/nav-templates.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Templates</span>
                </Link>
              </div>
            </div>

            <div className={styles.navGroup}>
              <p className={styles.navHeading}>PREFERENCES</p>
              <div className={styles.navList}>
                <Link href="/settings" className={styles.navLink}>
                  <img
                    src="/figma/dashboard/nav-settings.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Settings</span>
                </Link>
                <Link href="/help" className={styles.navLink}>
                  <img
                    src="/figma/dashboard/nav-help.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Help &amp; Support</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.sidebarBottom}>
          {/* Quick Start Guide Card */}
          <div className={styles.quickGuideCard}>
            <img
              src="/figma/dashboard/quick-start.svg"
              alt=""
              className={styles.quickGuideIcon}
            />
            <h4>Quick Start Guide</h4>
            <p>Learn how to send your first invoice in a few minutes.</p>
            <button
              type="button"
              className={styles.quickGuideBtn}
              onClick={() => router.push("/dashboard")}
            >
              <span>Open Guide</span>
              <span className={styles.quickGuideBtnArrow}>➔</span>
            </button>
          </div>

          {/* Profile Row */}
          <div className={styles.profileRow}>
            <img
              src="/figma/dashboard/avatar.png"
              alt={userName}
              className={styles.profileAvatar}
            />
            <div className={styles.profileCopy}>
              <strong>{userName}</strong>
              <small>{userRole}</small>
            </div>
            <button
              type="button"
              className={styles.profileDotsBtn}
              aria-label="User menu"
              onClick={() => router.push("/login")}
            >
              <img src="/figma/dashboard/dots.svg" alt="" width="16" height="16" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Container */}
      <main className={styles.main}>
        {/* Topbar */}
        <header className={styles.topbar}>
          <div className={styles.searchWrap}>
            <img
              src="/figma/dashboard/search.svg"
              alt=""
              className={styles.searchIcon}
            />
            <input
              id={searchInputId}
              type="search"
              placeholder="Search anything..."
              className={styles.searchInput}
            />
            <kbd className={styles.searchKbd}>⌘K</kbd>
          </div>

          <div className={styles.topbarActions}>
            <button
              type="button"
              className={styles.bellBtn}
              aria-label="Notifications"
            >
              <img
                src="/figma/dashboard/bell.svg"
                alt=""
                className={styles.bellIcon}
              />
            </button>
            <button
              type="button"
              className={styles.profileMenu}
              onClick={() => router.push("/login")}
            >
              <img
                src="/figma/dashboard/avatar.png"
                alt={userName}
                className={styles.profileMenuAvatar}
              />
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
                <div className={styles.metricValue}>8</div>
                <div className={styles.metricSubtext}>6 active · 2 archived</div>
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
                <div className={styles.metricValue}>$24,860.00</div>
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
                <div className={styles.metricValue}>$6,440.00</div>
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
                          ${client.amount.toFixed(2)}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`${styles.statusBadge} ${
                            client.status === "Active"
                              ? styles.statusActive
                              : styles.statusOverdue
                          }`}
                        >
                          {client.status}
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
                      <td
                        colSpan={6}
                        style={{
                          textAlign: "center",
                          padding: "36px 0",
                          color: "var(--dash-dim)",
                        }}
                      >
                        No clients found matching &ldquo;{searchQuery}&rdquo;
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Table Footer */}
            <div className={styles.tableFooter}>
              <button
                type="button"
                className={styles.exportBtn}
                onClick={handleExport}
              >
                Export client directory
              </button>

              <div className={styles.pagination}>
                <button
                  type="button"
                  className={styles.pageBtn}
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className={`${styles.pageBtn} ${styles.pageBtnNumber} ${
                    currentPage === 1 ? styles.pageBtnActive : ""
                  }`}
                  onClick={() => setCurrentPage(1)}
                >
                  1
                </button>
                <button
                  type="button"
                  className={`${styles.pageBtn} ${styles.pageBtnNumber} ${
                    currentPage === 2 ? styles.pageBtnActive : ""
                  }`}
                  onClick={() => setCurrentPage(2)}
                >
                  2
                </button>
                <button
                  type="button"
                  className={styles.pageBtn}
                  disabled={currentPage === 2}
                  onClick={() => setCurrentPage(2)}
                >
                  Next
                </button>
              </div>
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
                  placeholder="e.g. Acme Studio"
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
                  placeholder="e.g. contact@acme.com"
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
                  placeholder="e.g. 1500.00"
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
