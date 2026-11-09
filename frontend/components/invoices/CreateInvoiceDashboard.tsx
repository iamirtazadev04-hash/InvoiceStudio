"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./CreateInvoiceDashboard.module.css";
import { listClients, type BackendClient } from "../../lib/api/clients";
import { createInvoice } from "../../lib/api/invoices";
import { getAccessToken } from "../../lib/auth/auth-api";
import { calculateInvoice } from "../../lib/invoice/calculations";
import type { Invoice } from "../../lib/invoice/types";
import InvoicePreview from "./InvoicePreview";

interface ClientOption {
  id: string;
  name: string;
  email: string;
  address: string;
  initials: string;
}

interface ItemRow {
  id: string;
  description: string;
  quantity: number;
  rate: number;
}

const CLIENT_OPTIONS: ClientOption[] = [
  {
    id: "client-1",
    name: "Olivia Rhye",
    email: "olivia@rhye.design",
    address: "18 Market Street, San Francisco, CA 94103",
    initials: "OR",
  },
  {
    id: "client-2",
    name: "Acme Global Corp",
    email: "billing@acmeglobal.com",
    address: "450 Lexington Ave, New York, NY 10017",
    initials: "AG",
  },
  {
    id: "client-3",
    name: "Mokanata Studio",
    email: "contact@mokanata.io",
    address: "240 Stockton St, San Francisco, CA 94108",
    initials: "MS",
  },
];

const ACCENT_COLORS = [
  { label: "White", value: "#FFFFFF", bg: "#FFFFFF", border: "#D4D4D8" },
  { label: "Soft Mint", value: "#D8F5E5", bg: "#D8F5E5", border: "#B5EDCD" },
  { label: "Soft Blue", value: "#D5E4F8", bg: "#D5E4F8", border: "#B9D4F5" },
  { label: "Soft Cream", value: "#F7F2E9", bg: "#F7F2E9", border: "#EADFCB" },
  { label: "Soft Lavender", value: "#EBD8F8", bg: "#EBD8F8", border: "#DDC0F5" },
];

const FONT_OPTIONS = [
  { label: "Aclonica", value: "Aclonica, sans-serif" },
  { label: "Archivo", value: "Archivo, sans-serif" },
  { label: "Inter", value: "Inter, sans-serif" },
  { label: "IBM Plex Mono", value: "'IBM Plex Mono', monospace" },
];

export default function CreateInvoiceDashboard() {
  const router = useRouter();
  const searchInputId = useId();

  // Workspace & User
  const workspaceName = "Jackson Studio";
  const userName = "John Jackson";
  const userRole = "Workspace Admin";

  // Form State
  const [clientOptions, setClientOptions] = useState<ClientOption[]>(CLIENT_OPTIONS);
  const [selectedClientId, setSelectedClientId] = useState<string>("client-1");
  const [invoiceNumber, setInvoiceNumber] = useState<string>("INV#16");
  const [issueDate, setIssueDate] = useState<string>("2026-11-01");
  const [dueDate, setDueDate] = useState<string>("2026-11-14");
  const issueDateInputRef = useRef<HTMLInputElement>(null);
  const dueDateInputRef = useRef<HTMLInputElement>(null);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [taxPercent, setTaxPercent] = useState<number>(0);
  const [paymentTerms, setPaymentTerms] = useState<string>("Net 14 days");
  const [paymentMethod, setPaymentMethod] = useState<string>("Bank transfer");
  const [noteToClient, setNoteToClient] = useState<string>(
    "Thank you for trusting Jackson Studio with your brand."
  );

  // Customization State - Default to Soft Cream (#F7F2E9) matching the Figma screenshot!
  const [accentColor, setAccentColor] = useState<string>("#F7F2E9");
  const [fontFamily, setFontFamily] = useState<string>("Aclonica, sans-serif");
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [previewModalOpen, setPreviewModalOpen] = useState<boolean>(false);
  const [autoDownloadPdf, setAutoDownloadPdf] = useState<boolean>(false);

  // Load clients and query params on mount
  useEffect(() => {
    let active = true;
    async function loadData() {
      // Check query param for template
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const tmpl = params.get("template");
        if (tmpl === "minimal") {
          setAccentColor("#FFFFFF");
          setFontFamily("Archivo, sans-serif");
        } else if (tmpl === "bold") {
          setAccentColor("#171615");
          setFontFamily("Inter, sans-serif");
        } else if (tmpl === "studio") {
          setAccentColor("#F7F2E9");
          setFontFamily("Aclonica, sans-serif");
        } else if (tmpl === "essential") {
          setAccentColor("#D8F5E5");
          setFontFamily("'IBM Plex Mono', monospace");
        }

        // Auto-open preview + trigger PDF download when coming from dashboard
        if (params.get("download") === "1") {
          setPreviewModalOpen(true);
          setAutoDownloadPdf(true);
        }

        // Auto-open preview and trigger WhatsApp flow with PDF
        if (params.get("whatsapp") === "1") {
          setPreviewModalOpen(true);
          setAutoDownloadPdf(true);
          const pdfMessage = encodeURIComponent(
            "Hello, please find attached invoice in PDF format. Thank you!"
          );
          setTimeout(() => {
            window.open(`https://wa.me/?text=${pdfMessage}`, "_blank");
          }, 1200);
        }
      }

      // Fetch clients from backend
      try {
        const token = getAccessToken();
        if (!token) return;
        const fetched = await listClients();
        if (active && fetched.length > 0) {
          const mapped: ClientOption[] = fetched.map((bc) => ({
            id: bc.id,
            name: bc.name,
            email: bc.email ?? `${bc.name.toLowerCase().replace(/\s+/g, "")}@example.com`,
            address: bc.address ?? "Standard Billing Address",
            initials:
              bc.name
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("")
                .toUpperCase() || "CL",
          }));
          const existingNames = new Set(mapped.map((m) => m.name.toLowerCase()));
          const extra = CLIENT_OPTIONS.filter((c) => !existingNames.has(c.name.toLowerCase()));
          setClientOptions([...mapped, ...extra]);
          if (mapped[0]) {
            setSelectedClientId(mapped[0].id);
          }
        }
      } catch {
        // fallback to default client options
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, []);

  // Line items
  const [items, setItems] = useState<ItemRow[]>([
    {
      id: "item-1",
      description: "Brand strategy workshop",
      quantity: 1,
      rate: 500,
    },
    {
      id: "item-2",
      description: "Visual identity refinements",
      quantity: 3,
      rate: 120,
    },
  ]);

  const selectedClient = useMemo(
    () => clientOptions.find((c) => c.id === selectedClientId) ?? clientOptions[0] ?? CLIENT_OPTIONS[0],
    [clientOptions, selectedClientId]
  );

  const previewInvoice = useMemo<Invoice>(
    () => ({
      id: "draft",
      invoiceNumber: invoiceNumber.trim() || "Draft",
      currency: "USD",
      issuedAt: issueDate,
      dueAt: dueDate,
      sender: { name: workspaceName },
      client: {
        name: selectedClient.name,
        email: selectedClient.email,
        address: selectedClient.address,
      },
      items: items.map((item) => ({
        id: item.id,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.rate,
      })),
      discountType: discountPercent > 0 ? "PERCENTAGE" : "NONE",
      discountValue: discountPercent,
      taxRate: taxPercent / 100,
      notes: noteToClient,
      paymentTerms: [paymentTerms, paymentMethod].filter(Boolean).join(" · "),
    }),
    [
      workspaceName,
      invoiceNumber,
      issueDate,
      dueDate,
      selectedClient,
      items,
      discountPercent,
      taxPercent,
      noteToClient,
      paymentTerms,
      paymentMethod,
    ],
  );
  const previewCalculation = useMemo(
    () => calculateInvoice(previewInvoice),
    [previewInvoice],
  );

  // Totals calculations
  const subtotal = useMemo(() => {
    return items.reduce((acc, item) => acc + (item.quantity * item.rate || 0), 0);
  }, [items]);

  const discountAmount = useMemo(() => {
    return (subtotal * discountPercent) / 100;
  }, [subtotal, discountPercent]);

  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxAmount = useMemo(() => {
    return (taxableAmount * taxPercent) / 100;
  }, [taxableAmount, taxPercent]);

  const totalDue = useMemo(() => {
    return taxableAmount + taxAmount;
  }, [taxableAmount, taxAmount]);

  function handleAddItem() {
    setItems((prev) => [
      ...prev,
      {
        id: "item-" + Date.now(),
        description: "",
        quantity: 1,
        rate: 0,
      },
    ]);
  }

  function handleRemoveItem(id: string) {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  function handleUpdateItem(id: string, field: keyof ItemRow, value: string | number) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  }

  async function handleSaveDraft() {
    setIsSaving(true);
    try {
      const isoIssue = issueDate ? new Date(issueDate).toISOString() : new Date().toISOString();
      const isoDue = dueDate ? new Date(dueDate).toISOString() : new Date(Date.now() + 14 * 86400000).toISOString();
      const newInvoiceNumber = invoiceNumber.trim() || `INV#${Math.floor(Math.random() * 90 + 10)}`;

      const newInvoiceRecord = {
        id: "inv-" + Date.now(),
        invoiceNumber: newInvoiceNumber,
        status: "DRAFT" as const,
        currency: "USD",
        clientName: selectedClient.name,
        clientEmail: selectedClient.email || null,
        totalAmount: totalDue,
        balanceDue: totalDue,
        issuedAt: isoIssue,
        dueAt: isoDue,
        paidAt: null,
      };

      // Always save locally so it's guaranteed visible in the table
      try {
        const raw = localStorage.getItem("invoicestudio_local_invoices");
        const list = raw ? JSON.parse(raw) : [];
        localStorage.setItem(
          "invoicestudio_local_invoices",
          JSON.stringify([newInvoiceRecord, ...list])
        );
      } catch {}

      // If logged in, also sync to backend
      const token = getAccessToken();
      if (token) {
        try {
          await createInvoice({
            clientName: selectedClient.name,
            clientEmail: selectedClient.email || undefined,
            clientAddress: selectedClient.address || undefined,
            currency: "USD",
            issuedAt: isoIssue,
            dueAt: isoDue,
            paymentTerms: paymentTerms || undefined,
            notes: noteToClient || undefined,
            taxRate: taxPercent > 0 ? taxPercent / 100 : undefined,
            items: items.map((it) => ({
              description: it.description || "Service item",
              quantity: it.quantity > 0 ? it.quantity : 1,
              unitPrice: it.rate >= 0 ? it.rate : 0,
            })),
          });
        } catch (apiError) {
          console.warn("Backend sync failed, saved locally", apiError);
        }
      }

      setIsSaved(true);
      setTimeout(() => {
        setIsSaved(false);
        router.push("/dashboard");
      }, 900);
    } catch {
      setIsSaved(true);
      setTimeout(() => {
        setIsSaved(false);
        router.push("/dashboard");
      }, 900);
    } finally {
      setIsSaving(false);
    }
  }

  function formatDate(dStr: string) {
    if (!dStr) return "";
    const [y, m, d] = dStr.split("-").map(Number);
    if (!y || !m || !d) return dStr;
    const dateObj = new Date(y, m - 1, d);
    return dateObj.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  }

  return (
    <div className={styles.dashboard}>
      {/* Sidebar Navigation */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarMain}>
          {/* Logo */}
          <Link href="/" className={styles.brandLogo} aria-label="Invoice Studio Home">
            Logo
          </Link>

          {/* Workspace Switcher */}
          <button className={styles.workspaceCard} type="button">
            <span className={styles.workspaceAvatar}>JS</span>
            <div className={styles.workspaceCopy}>
              <small>WORKSPACE</small>
              <strong>{workspaceName}</strong>
            </div>
            <span className={styles.chevronUpDown} aria-hidden="true">
              ⬍
            </span>
          </button>

          {/* Navigation Items */}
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
                <Link
                  href="/create"
                  className={`${styles.navLink} ${styles.navLinkActive}`}
                >
                  <img
                    src="/figma/dashboard/nav-create.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Create Invoice</span>
                </Link>
                <Link href="/clients" className={styles.navLink}>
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
            <button type="button" className={styles.quickGuideBtn} onClick={() => router.push("/dashboard")}>
              <span>Open Guide</span>
              <span className={styles.quickGuideBtnArrow}>➔</span>
            </button>
          </div>

          {/* User Profile */}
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
            <button className={styles.profileDotsBtn} type="button" aria-label="Account options">
              <img src="/figma/dashboard/dots.svg" alt="" width="20" height="20" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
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
              type="text"
              placeholder="Search anything..."
              className={styles.searchInput}
            />
            <kbd className={styles.searchKbd}>⌘K</kbd>
          </div>

          <div className={styles.topbarActions}>
            <button className={styles.bellBtn} type="button" aria-label="Notifications">
              <img
                src="/figma/dashboard/bell.svg"
                alt=""
                className={styles.bellIcon}
              />
            </button>
            <button className={styles.profileMenu} type="button">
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

        {/* Content Body */}
        <div className={styles.content}>
          {/* Title and Actions */}
          <div className={styles.pageHeader}>
            <div className={styles.titleArea}>
              <h1>Create Invoice</h1>
              <p>Turn your work into a beautifully clear invoice.</p>
            </div>
            <div className={styles.headerActions}>
              <button
                type="button"
                className={styles.btnCancel}
                onClick={() => router.push("/dashboard")}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.btnReviewInvoice}
                onClick={() => setPreviewModalOpen(true)}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M7 3h8l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
                  <path d="M15 3v6h6M9 14h6M9 18h6" />
                </svg>
                <span>Review &amp; send</span>
              </button>
              <button
                type="button"
                className={styles.btnSaveDraft}
                onClick={handleSaveDraft}
                disabled={isSaving}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
                  <polyline points="17 21 17 13 7 13 7 21"/>
                  <polyline points="7 3 7 8 15 8"/>
                </svg>
                <span>{isSaving ? "Saving..." : isSaved ? "Saved!" : "Save Draft"}</span>
              </button>
            </div>
          </div>

          {/* Stepper Bar */}
          <div className={styles.stepperBar}>
            <div className={styles.stepperSteps}>
              <div className={styles.stepActive}>
                <span className={styles.stepNumberActive}>1</span>
                <span>Invoice details</span>
              </div>
              <div className={styles.stepInactive}>
                <span className={styles.stepNumberInactive}>2</span>
                <span>Review &amp; send</span>
              </div>
            </div>
            <div className={styles.draftStatus}>
              Draft · INV#13 · {isSaved ? "Saved just now" : "Saved just now"}
            </div>
          </div>

          {/* Form & Preview Grid */}
          <div className={styles.layoutGrid}>
            {/* Form Column */}
            <div className={styles.formColumn}>
              {/* Card 1: Invoice Details */}
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h3>Invoice details</h3>
                </div>

                <div className={styles.fieldGroup}>
                  <label htmlFor="client-select" className={styles.fieldLabel}>Bill to</label>
                  <div className={styles.clientSelectRow}>
                    <div className={styles.selectWrap}>
                      <select
                        id="client-select"
                        className={styles.selectInput}
                        value={selectedClientId}
                        onChange={(e) => setSelectedClientId(e.target.value)}
                      >
                        {clientOptions.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <span className={styles.selectChevron}>⌵</span>
                    </div>
                    <button
                      type="button"
                      className={styles.btnNewClient}
                      onClick={async () => {
                        const name = prompt("Enter client name:");
                        if (name && name.trim()) {
                          const trimmed = name.trim();
                          const initials =
                            trimmed
                              .split(" ")
                              .map((n) => n[0])
                              .slice(0, 2)
                              .join("")
                              .toUpperCase() || "CL";
                          const newC: ClientOption = {
                            id: "client-" + Date.now(),
                            name: trimmed,
                            email: trimmed.toLowerCase().replace(/\s+/g, "") + "@company.com",
                            address: "Custom Business Address",
                            initials,
                          };
                          setClientOptions((prev) => [...prev, newC]);
                          setSelectedClientId(newC.id);
                        }
                      }}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                      <span>New client</span>
                    </button>
                  </div>
                </div>

                {/* Client Detail Sub-box */}
                <div className={styles.clientDetailsBox}>
                  <div className={styles.clientAvatar}>{selectedClient.initials}</div>
                  <div className={styles.clientInfo}>
                    <span className={styles.clientEmail}>{selectedClient.email}</span>
                    <span className={styles.clientAddress}>{selectedClient.address}</span>
                  </div>
                </div>

                {/* 3-Column Dates Grid */}
                <div className={styles.datesGrid}>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="inv-num" className={styles.fieldLabel}>Invoice number</label>
                    <input
                      id="inv-num"
                      type="text"
                      className={styles.textInput}
                      value={invoiceNumber}
                      onChange={(e) => setInvoiceNumber(e.target.value)}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="issue-date" className={styles.fieldLabel}>Issue date</label>
                    <div className={styles.dateInputWrap}>
                      <input
                        ref={issueDateInputRef}
                        id="issue-date"
                        type="date"
                        className={styles.dateInput}
                        value={issueDate}
                        onChange={(e) => setIssueDate(e.target.value)}
                        onClick={() => {
                          try {
                            issueDateInputRef.current?.showPicker?.();
                          } catch {}
                        }}
                      />
                      <button
                        type="button"
                        className={styles.calendarIcon}
                        onClick={() => {
                          try {
                            issueDateInputRef.current?.showPicker?.();
                          } catch {}
                        }}
                        aria-label="Choose issue date"
                      >
                        <img src="/figma/dashboard/calendar.svg" alt="" width="16" height="16" />
                      </button>
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="due-date" className={styles.fieldLabel}>Due date</label>
                    <div className={styles.dateInputWrap}>
                      <input
                        ref={dueDateInputRef}
                        id="due-date"
                        type="date"
                        className={styles.dateInput}
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        onClick={() => {
                          try {
                            dueDateInputRef.current?.showPicker?.();
                          } catch {}
                        }}
                      />
                      <button
                        type="button"
                        className={styles.calendarIcon}
                        onClick={() => {
                          try {
                            dueDateInputRef.current?.showPicker?.();
                          } catch {}
                        }}
                        aria-label="Choose due date"
                      >
                        <img src="/figma/dashboard/calendar.svg" alt="" width="16" height="16" />
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Card 2: Items & services */}
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h3>Items &amp; services</h3>
                  <span className={styles.currencyIndicator}>USD ($)</span>
                </div>

                <div className={styles.itemsTable}>
                  <div className={styles.itemsHeader}>
                    <span>DESCRIPTION</span>
                    <span>QTY</span>
                    <span>RATE</span>
                    <span style={{ textAlign: "right" }}>AMOUNT</span>
                    <span></span>
                  </div>

                  {items.map((item) => {
                    const rowTotal = (item.quantity * item.rate) || 0;
                    return (
                      <div key={item.id} className={styles.itemRow}>
                        <input
                          type="text"
                          aria-label="Item description"
                          placeholder="Item description"
                          className={styles.textInput}
                          value={item.description}
                          onChange={(e) =>
                            handleUpdateItem(item.id, "description", e.target.value)
                          }
                        />
                        <input
                          type="number"
                          aria-label="Quantity"
                          min="1"
                          style={{ textAlign: "center" }}
                          className={styles.textInput}
                          value={item.quantity}
                          onChange={(e) =>
                            handleUpdateItem(
                              item.id,
                              "quantity",
                              Math.max(1, Number(e.target.value) || 0)
                            )
                          }
                        />
                        <input
                          type="number"
                          aria-label="Rate"
                          min="0"
                          step="any"
                          className={styles.textInput}
                          value={item.rate}
                          onChange={(e) =>
                            handleUpdateItem(
                              item.id,
                              "rate",
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                        />
                        <span className={styles.itemAmount}>
                          ${rowTotal.toFixed(2)}
                        </span>
                        <button
                          type="button"
                          className={styles.btnDeleteRow}
                          onClick={() => handleRemoveItem(item.id)}
                          aria-label="Delete item"
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                          </svg>
                        </button>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    className={styles.btnAddItem}
                    onClick={handleAddItem}
                  >
                    <span>+ Add another item</span>
                  </button>
                </div>

                {/* Discount & Tax Dropdowns */}
                <div className={styles.summaryRow}>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="discount-select" className={styles.fieldLabel}>Discount</label>
                    <div className={styles.selectWrap}>
                      <select
                        id="discount-select"
                        className={styles.selectInput}
                        value={discountPercent}
                        onChange={(e) => setDiscountPercent(Number(e.target.value))}
                      >
                        <option value={0}>0%</option>
                        <option value={5}>5%</option>
                        <option value={10}>10%</option>
                        <option value={15}>15%</option>
                        <option value={20}>20%</option>
                      </select>
                      <span className={styles.selectChevron}>⌵</span>
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="tax-select" className={styles.fieldLabel}>Tax</label>
                    <div className={styles.selectWrap}>
                      <select
                        id="tax-select"
                        className={styles.selectInput}
                        value={taxPercent}
                        onChange={(e) => setTaxPercent(Number(e.target.value))}
                      >
                        <option value={0}>No tax (0%)</option>
                        <option value={5}>VAT (5%)</option>
                        <option value={10}>Sales Tax (10%)</option>
                        <option value={18}>GST (18%)</option>
                      </select>
                      <span className={styles.selectChevron}>⌵</span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Card 3: Payment & notes */}
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h3>Payment &amp; notes</h3>
                </div>

                <div className={styles.paymentTermsRow}>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="payment-terms-select" className={styles.fieldLabel}>Payment terms</label>
                    <div className={styles.selectWrap}>
                      <select
                        id="payment-terms-select"
                        className={styles.selectInput}
                        value={paymentTerms}
                        onChange={(e) => setPaymentTerms(e.target.value)}
                      >
                        <option value="Net 14 days">Net 14 days</option>
                        <option value="Due on receipt">Due on receipt</option>
                        <option value="Net 30 days">Net 30 days</option>
                        <option value="Net 60 days">Net 60 days</option>
                      </select>
                      <span className={styles.selectChevron}>⌵</span>
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="payment-method-select" className={styles.fieldLabel}>Payment method</label>
                    <div className={styles.selectWrap}>
                      <select
                        id="payment-method-select"
                        className={styles.selectInput}
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                      >
                        <option value="Bank transfer">Bank transfer</option>
                        <option value="Credit card">Credit card</option>
                        <option value="Stripe">Stripe</option>
                        <option value="PayPal">PayPal</option>
                        <option value="Cash">Cash</option>
                      </select>
                      <span className={styles.selectChevron}>⌵</span>
                    </div>
                  </div>
                </div>

                <div className={styles.fieldGroup}>
                  <label htmlFor="notes-textarea" className={styles.fieldLabel}>Note to client</label>
                  <textarea
                    id="notes-textarea"
                    rows={2}
                    className={styles.textareaInput}
                    value={noteToClient}
                    onChange={(e) => setNoteToClient(e.target.value)}
                  />
                </div>
              </section>
            </div>

            {/* Right Preview & Customization Column */}
            <div className={styles.previewColumn}>
              {/* Card 1: Live Preview */}
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h3>Live preview</h3>
                  <button
                    type="button"
                    className={styles.profileDotsBtn}
                    aria-label="Fullscreen preview"
                    onClick={() => setPreviewModalOpen(true)}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="15 3 21 3 21 9"/>
                      <polyline points="9 21 3 21 3 15"/>
                      <line x1="21" y1="3" x2="14" y2="10"/>
                      <line x1="3" y1="21" x2="10" y2="14"/>
                    </svg>
                  </button>
                </div>

                {/* Miniature A4 Invoice Paper (Soft Warm Cream default matching Figma) */}
                <div
                  className={styles.paperContainer}
                  style={{
                    backgroundColor: accentColor,
                    fontFamily: fontFamily,
                  }}
                >
                  <div className={styles.paperHeader}>
                    <div className={styles.paperBrand}>
                      <h4>{workspaceName}</h4>
                      <p>Design with purpose.</p>
                    </div>
                    <div className={styles.paperInvoiceTitle}>INVOICE</div>
                  </div>

                  <div className={styles.paperDivider} />

                  <div className={styles.paperMetaRow}>
                    <div>
                      <div className={styles.paperMetaLabel}>BILL TO</div>
                      <div className={styles.paperMetaVal}>{selectedClient.name}</div>
                      <div className={styles.paperMetaSub}>{selectedClient.email}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div className={styles.paperMetaLabel}>
                        {invoiceNumber || "Draft invoice"}
                      </div>
                      <div className={styles.paperMetaSub}>
                        Issued {formatDate(issueDate)}
                      </div>
                      <div className={styles.paperMetaSub}>
                        Due {formatDate(dueDate)}
                      </div>
                    </div>
                  </div>

                  {/* Items Preview */}
                  <div className={styles.paperTable}>
                    <div className={styles.paperTableHeader}>
                      <span>DESCRIPTION</span>
                      <span>AMOUNT</span>
                    </div>
                    {items.map((it) => (
                      <div key={it.id} className={styles.paperTableRow}>
                        <span>{it.description || "Untitled item"}</span>
                        <strong>${((it.quantity * it.rate) || 0).toFixed(2)}</strong>
                      </div>
                    ))}
                  </div>

                  {/* Total row */}
                  <div className={styles.paperTotalRow}>
                    <span className={styles.paperTotalLabel}>Total due</span>
                    <span className={styles.paperTotalValue}>${totalDue.toFixed(2)}</span>
                  </div>

                  {/* Footer note + avatar row */}
                  <div className={styles.paperFooterRow}>
                    <div className={styles.paperFooterNote}>
                      {noteToClient || "Thank you for trusting Jackson Studio with your brand."}
                    </div>
                    <div className={styles.paperClientAvatar}>
                      {selectedClient.initials.charAt(0)}
                    </div>
                  </div>
                </div>
              </section>

              {/* Card 2: Colors */}
              <div className={styles.previewColumnSpacer}>
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h3>Colors</h3>
                  <span className={styles.currencyIndicator}>Accent color</span>
                </div>

                <div className={styles.swatchesRow}>
                  {ACCENT_COLORS.map((swatch) => (
                    <button
                      key={swatch.value}
                      type="button"
                      aria-label={`Select ${swatch.label}`}
                      className={`${styles.swatchBtn} ${
                        accentColor === swatch.value ? styles.swatchActive : ""
                      }`}
                      style={{
                        backgroundColor: swatch.bg,
                        borderColor: swatch.border,
                      }}
                      onClick={() => setAccentColor(swatch.value)}
                    />
                  ))}
                  <button
                    type="button"
                    className={styles.btnCustomColor}
                    onClick={() => {
                      const custom = prompt("Enter Hex color (e.g. #FDF2E9):");
                      if (custom) setAccentColor(custom);
                    }}
                  >
                    <span className={styles.rainbowWheel} aria-hidden="true" />
                    <span>+ Customs</span>
                  </button>
                </div>
              </section>

              {/* Card 3: Typography */}
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h3>Typography</h3>
                  <span className={styles.currencyIndicator}>Font styles</span>
                </div>

                <div className={styles.selectWrap}>
                  <select
                    aria-label="Select typography"
                    className={styles.selectInput}
                    value={fontFamily}
                    onChange={(e) => setFontFamily(e.target.value)}
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <span className={styles.selectChevron}>⌵</span>
                </div>

                <p className={styles.typeSubtext}>
                  Choose how your invoice reads. Changes appear instantly in the preview.
                </p>
              </section>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Fullscreen Preview Modal */}
      {previewModalOpen ? (
        <div
          className={styles.modalBackdrop}
          onClick={() => setPreviewModalOpen(false)}
        >
          <div
            className={styles.modalContent}
            role="dialog"
            aria-modal="true"
            aria-labelledby="invoice-review-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h2 id="invoice-review-title" className={styles.modalTitle}>
                Review &amp; send invoice
              </h2>
              <button
                type="button"
                className={styles.btnCancel}
                onClick={() => setPreviewModalOpen(false)}
                aria-label="Close invoice review"
              >
                Close
              </button>
            </div>
            <InvoicePreview
              invoice={previewInvoice}
              calculation={previewCalculation}
              autoDownload={autoDownloadPdf}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
