"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./CreateInvoiceDashboard.module.css";
import { createClient, listClients, type BackendClient } from "../../lib/api/clients";
import { createInvoice } from "../../lib/api/invoices";
import { getAccessToken } from "../../lib/auth/auth-api";
import { fetchUserProfile } from "../../lib/api/settings";
import UserAvatar from "../auth/UserAvatar";
import { calculateInvoice } from "../../lib/invoice/calculations";
import { compareIsoDates, isValidIsoDate } from "../../lib/invoice/dateInput";
import {
  getInvoiceFontPreset,
  INVOICE_FONT_PRESETS,
  invoiceThemeStyle,
  presetForTemplate,
  resolveInvoiceTheme,
} from "../../lib/invoice/theme";
import type { Invoice } from "../../lib/invoice/types";
import InvoicePreview from "./InvoicePreview";
import SegmentedDateInput from "./SegmentedDateInput";
import segmentStyles from "./SegmentedDateInput.module.css";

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
  subDescription?: string;
  quantity: number;
  rate: number;
}

const DEFAULT_FALLBACK_CLIENT: ClientOption = {
  id: "client-olivia",
  name: "Olivia Rhye",
  email: "olivia@rhye.design",
  address: "18 Market Street, San Francisco, CA 94103",
  initials: "OR",
};

const CLIENT_OPTIONS: ClientOption[] = [DEFAULT_FALLBACK_CLIENT];

const ACCENT_COLORS = [
  { label: "White", value: "#FFFFFF", bg: "#FFFFFF", border: "#D4D4D8" },
  { label: "Soft Mint", value: "#D8F5E5", bg: "#D8F5E5", border: "#B5EDCD" },
  { label: "Soft Blue", value: "#D5E4F8", bg: "#D5E4F8", border: "#B9D4F5" },
  { label: "Soft Cream", value: "#F7F2E9", bg: "#F7F2E9", border: "#EADFCB" },
  { label: "Soft Lavender", value: "#EBD8F8", bg: "#EBD8F8", border: "#DDC0F5" },
];

export default function CreateInvoiceDashboard() {
  const router = useRouter();
  const searchInputId = useId();

  // Workspace & User
  const [workspaceName, setWorkspaceName] = useState("My workspace");
  const [userName, setUserName] = useState("Account");
  const [userPhotoURL, setUserPhotoURL] = useState<string>();
  const [userRole, setUserRole] = useState("Member");

  // Form State
  const [clientOptions, setClientOptions] = useState<ClientOption[]>(CLIENT_OPTIONS);
  const [selectedClientId, setSelectedClientId] = useState<string>("client-olivia");
  const [invoiceNumber, setInvoiceNumber] = useState<string>("");
  const [issueDate, setIssueDate] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");
  const issueDateInputRef = useRef<HTMLInputElement>(null);
  const dueDateInputRef = useRef<HTMLInputElement>(null);
  const colorInputRef = useRef<HTMLInputElement>(null);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [taxPercent, setTaxPercent] = useState<number>(0);
  const [currency, setCurrency] = useState<string>("USD");
  const [paymentTerms, setPaymentTerms] = useState<string>("Net 14 days");
  const [paymentMethod, setPaymentMethod] = useState<string>("Bank transfer");
  const [noteToClient, setNoteToClient] = useState<string>("");

  // New Client Modal State
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const [newClientEmail, setNewClientEmail] = useState("");
  const [newClientAddress, setNewClientAddress] = useState("");
  const [isCreatingClient, setIsCreatingClient] = useState(false);

  // Sub-description visibility per item
  const [showSubdesc, setShowSubdesc] = useState<Record<string, boolean>>({});

  // Customization State - Default to the Studio preset matching the Figma screenshot.
  const [accentColor, setAccentColor] = useState<string>("#F7F2E9");
  const [fontPreset, setFontPreset] = useState<string>("studio");
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>("");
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
        const templatePreset = presetForTemplate(tmpl);
        if (templatePreset) {
          setFontPreset(templatePreset);
          setAccentColor(getInvoiceFontPreset(templatePreset).accent);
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

      try {
        const profile = await fetchUserProfile();
        if (active && profile) {
          if (profile.name && profile.name !== "Account") setUserName(profile.name);
          setUserPhotoURL(profile.photoURL);
          if (profile.organizationName && profile.organizationName !== "My workspace") {
            setWorkspaceName(profile.organizationName);
          }
          if (profile.organizationRole && profile.organizationRole !== "Member") {
            setUserRole(profile.organizationRole);
          }
        }
      } catch {
        // Keep defaults if profile loading fails.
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
          setClientOptions(mapped);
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

  // Line items (empty by default; grey hints show when fields are blank)
  const [items, setItems] = useState<ItemRow[]>([
    {
      id: "item-1",
      description: "",
      quantity: 0,
      rate: 0,
    },
    {
      id: "item-2",
      description: "",
      quantity: 0,
      rate: 0,
    },
  ]);

  async function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    if (!newClientName.trim()) return;
    setIsCreatingClient(true);
    try {
      const trimmed = newClientName.trim();
      const initials =
        trimmed
          .split(" ")
          .map((n) => n[0])
          .slice(0, 2)
          .join("")
          .toUpperCase() || "CL";

      let createdId = "client-" + Date.now();
      const token = getAccessToken();
      if (token) {
        try {
          const bc = await createClient({
            name: trimmed,
            email: newClientEmail.trim() || undefined,
            address: newClientAddress.trim() || undefined,
          });
          createdId = bc.id;
        } catch (err) {
          console.warn("Backend client creation failed, saving locally:", err);
        }
      }

      const newC: ClientOption = {
        id: createdId,
        name: trimmed,
        email:
          newClientEmail.trim() ||
          `${trimmed.toLowerCase().replace(/\s+/g, "")}@example.com`,
        address: newClientAddress.trim() || "Standard Billing Address",
        initials,
      };

      setClientOptions((prev) => [newC, ...prev]);
      setSelectedClientId(newC.id);
      setIsNewClientOpen(false);
      setNewClientName("");
      setNewClientEmail("");
      setNewClientAddress("");
    } finally {
      setIsCreatingClient(false);
    }
  }

  function toggleSubdesc(id: string) {
    setShowSubdesc((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  const selectedClient = useMemo(
    () => clientOptions.find((c) => c.id === selectedClientId) ?? clientOptions[0] ?? DEFAULT_FALLBACK_CLIENT,
    [clientOptions, selectedClientId]
  );

  const invoiceThemeSelection = useMemo(
    () => ({ fontPreset, accentColor }),
    [fontPreset, accentColor],
  );
  const miniPreviewThemeStyle = useMemo(
    () => invoiceThemeStyle(resolveInvoiceTheme(invoiceThemeSelection)),
    [invoiceThemeSelection],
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
      items: (items.some((it) => it.description.trim() || it.rate > 0)
        ? items
        : [
            { id: "preview-1", description: "Brand strategy workshop", quantity: 1, rate: 500 },
            { id: "preview-2", description: "Visual identity refinements", quantity: 3, rate: 120 },
          ]
      ).map((item) => ({
        id: item.id,
        description: item.description,
        quantity: item.quantity > 0 ? item.quantity : 1,
        unitPrice: item.rate,
      })),
      discountType: discountPercent > 0 ? "PERCENTAGE" : "NONE",
      discountValue: discountPercent,
      taxRate: taxPercent / 100,
      notes: noteToClient,
      paymentTerms: [paymentTerms, paymentMethod].filter(Boolean).join(" · "),
      theme: invoiceThemeSelection,
    }),
    [
      workspaceName,
      invoiceThemeSelection,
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
    return items.reduce((acc, item) => {
      const q = item.quantity > 0 ? item.quantity : 1;
      return acc + (item.rate > 0 ? q * item.rate : 0);
    }, 0);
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

  const hasUserItems = useMemo(() => {
    return items.some((it) => it.description.trim() !== "" || it.rate > 0);
  }, [items]);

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
    if (issueDate && !isValidIsoDate(issueDate)) {
      setFormError("Enter a valid issue date.");
      return;
    }
    if (dueDate && !isValidIsoDate(dueDate)) {
      setFormError("Enter a valid due date.");
      return;
    }
    if (issueDate && dueDate && compareIsoDates(dueDate, issueDate) < 0) {
      setFormError("Due date must be on or after the issue date.");
      return;
    }

    setFormError("");
    setIsSaving(true);
    try {
      const finalIssue = issueDate || new Date().toISOString().split("T")[0];
      const finalDue = dueDate || new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0];
      const isoIssue = new Date(finalIssue).toISOString();
      const isoDue = new Date(finalDue).toISOString();
      const newInvoiceNumber = invoiceNumber.trim() || `INV#${Math.floor(Math.random() * 90 + 10)}`;
      const finalTotal = hasUserItems ? totalDue : 860;

      const newInvoiceRecord = {
        id: "inv-" + Date.now(),
        invoiceNumber: newInvoiceNumber,
        status: "DRAFT" as const,
        currency: "USD",
        clientName: selectedClient.name,
        clientEmail: selectedClient.email || null,
        totalAmount: finalTotal,
        balanceDue: finalTotal,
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
            issuedAt: isoIssue || undefined,
            dueAt: isoDue,
            paymentTerms: paymentTerms || undefined,
            notes: noteToClient || undefined,
            taxRate: taxPercent > 0 ? taxPercent / 100 : undefined,
            items: (hasUserItems
              ? items.filter((it) => it.description.trim() || it.rate > 0)
              : [
                  { id: "1", description: "Brand strategy workshop", quantity: 1, rate: 500 },
                  { id: "2", description: "Visual identity refinements", quantity: 3, rate: 120 },
                ]
            ).map((it) => ({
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

  const dueDateError =
    issueDate && dueDate && compareIsoDates(dueDate, issueDate) < 0
      ? "Due date must be on or after the issue date."
      : "";

  return (
    <div className={styles.dashboard}>
      {/* Sidebar Navigation */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarMain}>
          {/* Logo */}
          <Link href="/" className={styles.brandLogo} aria-label="InvoiceStudio Home">
            Logo
          </Link>

          {/* Workspace Switcher */}
          <button className={styles.workspaceCard} type="button">
            <img
              src="/figma/dashboard/avatar.png"
              alt={workspaceName}
              className={styles.workspaceAvatar}
            />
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
            <UserAvatar name={userName} photoURL={userPhotoURL} className={styles.profileAvatar} />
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
              <button
                type="button"
                className={styles.btnReviewInvoice}
                onClick={() => setPreviewModalOpen(true)}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <line x1="22" y1="2" x2="11" y2="13"/>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                </svg>
                <span>Review &amp; send</span>
              </button>
            </div>
            {formError ? (
              <span className={segmentStyles.formError} role="alert">
                {formError}
              </span>
            ) : null}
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
                        {clientOptions.length === 0 && (
                          <option value="">No clients yet (click &ldquo;+ New client&rdquo;)</option>
                        )}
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
                      onClick={() => setIsNewClientOpen(true)}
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
                      placeholder="INV#16"
                      className={styles.textInput}
                      value={invoiceNumber}
                      onChange={(e) => setInvoiceNumber(e.target.value)}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="issue-date" className={styles.fieldLabel}>Issue date</label>
                    <div
                      className={styles.datePickerTrigger}
                      onClick={() => {
                        try {
                          issueDateInputRef.current?.showPicker?.();
                        } catch {}
                      }}
                    >
                      <span className={issueDate ? styles.dateDisplayText : styles.dateDisplayTextPlaceholder}>
                        {issueDate ? formatDate(issueDate) : "Nov 01, 2026"}
                      </span>
                      <img src="/figma/dashboard/calendar.svg" alt="" width="16" height="16" className={styles.calendarIconImg} />
                      <input
                        ref={issueDateInputRef}
                        id="issue-date"
                        type="date"
                        className={styles.hiddenNativeDate}
                        value={issueDate}
                        onChange={(e) => {
                          const val = e.target.value;
                          setIssueDate(val);
                          if (val && dueDate && dueDate < val) {
                            setDueDate(val);
                          }
                        }}
                      />
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="due-date" className={styles.fieldLabel}>Due date</label>
                    <div
                      className={styles.datePickerTrigger}
                      onClick={() => {
                        try {
                          dueDateInputRef.current?.showPicker?.();
                        } catch {}
                      }}
                    >
                      <span className={dueDate ? styles.dateDisplayText : styles.dateDisplayTextPlaceholder}>
                        {dueDate ? formatDate(dueDate) : "Nov 14, 2026"}
                      </span>
                      <img src="/figma/dashboard/calendar.svg" alt="" width="16" height="16" className={styles.calendarIconImg} />
                      <input
                        ref={dueDateInputRef}
                        id="due-date"
                        type="date"
                        min={issueDate || undefined}
                        className={styles.hiddenNativeDate}
                        value={dueDate}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (issueDate && val && val < issueDate) {
                            setDueDate(issueDate);
                          } else {
                            setDueDate(val);
                          }
                        }}
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* Card 2: Items & services */}
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h3>Items &amp; services</h3>
                  <div className={styles.currencyBadgeWrap}>
                    <select
                      className={styles.currencyBadgeSelect}
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      aria-label="Currency"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="PKR">PKR (₨)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                    </select>
                    <span className={styles.currencyBadgeChevron}>
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </span>
                  </div>
                </div>

                <div className={styles.itemsTable}>
                  <div className={styles.itemsHeader}>
                    <span>ITEM NAME</span>
                    <span style={{ textAlign: "center" }}>QTY</span>
                    <span>RATE</span>
                    <span style={{ textAlign: "right" }}>AMOUNT</span>
                    <span></span>
                  </div>

                  {items.map((item, index) => {
                    const q = item.quantity > 0 ? item.quantity : 1;
                    const rowTotal = item.rate > 0 ? q * item.rate : 0;
                    const defaultDescPlaceholder =
                      index === 0 ? "Brand strategy workshop" : index === 1 ? "Visual identity refinements" : "Item Name";
                    const defaultQtyPlaceholder =
                      index === 0 ? "1" : index === 1 ? "3" : "1";
                    const defaultRatePlaceholder =
                      index === 0 ? "500.00" : index === 1 ? "120.00" : "0.00";
                    const defaultAmountDisplay =
                      index === 0 ? "$500.00" : index === 1 ? "$360.00" : "$0.00";
                    const isRowEmpty = !item.description && !item.quantity && !item.rate;

                    return (
                      <div key={item.id} className={styles.itemBlock}>
                        <div className={styles.itemRow}>
                          <input
                            type="text"
                            aria-label="Item name"
                            placeholder={defaultDescPlaceholder}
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
                            placeholder={defaultQtyPlaceholder}
                            className={styles.textInput}
                            value={item.quantity === 0 ? "" : item.quantity}
                            onChange={(e) =>
                              handleUpdateItem(
                                item.id,
                                "quantity",
                                e.target.value === "" ? 0 : Math.max(1, Number(e.target.value) || 0)
                              )
                            }
                          />
                          <div className={styles.rateInputWrap}>
                            <span className={styles.rateSymbol}>$</span>
                            <input
                              type="number"
                              aria-label="Rate"
                              min="0"
                              step="any"
                              placeholder={defaultRatePlaceholder}
                              className={styles.rateInput}
                              value={item.rate === 0 ? "" : item.rate}
                              onChange={(e) =>
                                handleUpdateItem(
                                  item.id,
                                  "rate",
                                  e.target.value === "" ? 0 : Math.max(0, Number(e.target.value) || 0)
                                )
                              }
                            />
                          </div>
                          <span className={isRowEmpty ? styles.itemAmountPlaceholder : styles.itemAmount}>
                            {isRowEmpty ? defaultAmountDisplay : `$${rowTotal.toFixed(2)}`}
                          </span>
                          <button
                            type="button"
                            className={styles.btnDeleteRow}
                            onClick={() => handleRemoveItem(item.id)}
                            aria-label="Delete item"
                            disabled={items.length <= 1}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polyline points="3 6 5 6 21 6"/>
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            </svg>
                          </button>
                        </div>
                        {showSubdesc[item.id] ? (
                          <input
                            type="text"
                            placeholder="Additional description or item details..."
                            className={styles.textInput}
                            style={{ marginTop: 4, fontSize: "12.5px" }}
                            value={item.subDescription || ""}
                            onChange={(e) => handleUpdateItem(item.id, "subDescription", e.target.value)}
                          />
                        ) : (
                          <button
                            type="button"
                            className={styles.btnAddSubdesc}
                            onClick={() => toggleSubdesc(item.id)}
                          >
                            <span>+ Add another description</span>
                          </button>
                        )}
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
                    placeholder="Thank you for trusting Jackson Studio with your brand."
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
                  style={miniPreviewThemeStyle}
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
                      <div className={styles.paperMetaVal}>
                        {invoiceNumber || "INV#16"}
                      </div>
                      <div className={styles.paperMetaSub}>
                        Issued {formatDate(issueDate) || "Nov 01, 2026"}
                      </div>
                      <div className={styles.paperMetaSub}>
                        Due {formatDate(dueDate) || "Nov 14, 2026"}
                      </div>
                    </div>
                  </div>

                  {/* Items Preview */}
                  <div className={styles.paperTable}>
                    <div className={styles.paperTableHeader}>
                      <span>DESCRIPTION</span>
                      <span>AMOUNT</span>
                    </div>
                    {hasUserItems ? (
                      items
                        .filter((it) => it.description.trim() || it.rate > 0)
                        .map((it) => (
                          <div key={it.id} className={styles.paperTableRow}>
                            <span>{it.description || "Untitled item"}</span>
                            <strong>${(((it.quantity > 0 ? it.quantity : 1) * it.rate) || 0).toFixed(2)}</strong>
                          </div>
                        ))
                    ) : (
                      <>
                        <div className={styles.paperTableRow}>
                          <span>Brand strategy workshop</span>
                          <strong>$500.00</strong>
                        </div>
                        <div className={styles.paperTableRow}>
                          <span>Visual identity refinements</span>
                          <strong>$360.00</strong>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Total row */}
                  <div className={styles.paperTotalRow}>
                    <span className={styles.paperTotalLabel}>Total due</span>
                    <span className={styles.paperTotalValue}>
                      ${hasUserItems ? totalDue.toFixed(2) : "860.00"}
                    </span>
                  </div>

                  {/* Footer note */}
                  <div className={styles.paperFooterNote}>
                    {noteToClient || "Thank you for trusting Jackson Studio with your brand."}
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
                </div>

                <div className={styles.customColorRow}>
                  <div className={styles.rainbowWheel} />
                  <button
                    type="button"
                    className={styles.btnCustomColor}
                    onClick={() => colorInputRef.current?.click()}
                  >
                    + Custom
                  </button>
                  <input
                    ref={colorInputRef}
                    type="color"
                    className={styles.hiddenColorInput}
                    value={accentColor.startsWith("#") && accentColor.length === 7 ? accentColor : "#F7F2E9"}
                    onChange={(e) => setAccentColor(e.target.value)}
                  />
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
                    value={fontPreset}
                    onChange={(e) => {
                      const preset = getInvoiceFontPreset(e.target.value);
                      setFontPreset(preset.id);
                      setAccentColor(preset.accent);
                    }}
                  >
                    <option value="studio">Aclonica</option>
                    <option value="minimal">Inter</option>
                    <option value="bold">Archivo Black</option>
                    <option value="essential">IBM Plex Sans</option>
                    <option value="editorial">Playfair Display</option>
                    <option value="technical">Space Grotesk</option>
                    <option value="classic">Cormorant Garamond</option>
                    <option value="friendly">Fraunces</option>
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

      {/* New Client Modal */}
      {isNewClientOpen ? (
        <div
          className={styles.modalBackdrop}
          onClick={() => setIsNewClientOpen(false)}
        >
          <div
            className={styles.clientModalCard}
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-client-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.clientModalHeader}>
              <h3 id="new-client-title">Add New Client</h3>
              <button
                type="button"
                className={styles.btnDeleteRow}
                onClick={() => setIsNewClientOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateClient} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Client / Company Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Acme Corp"
                  className={styles.textInput}
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Email Address</label>
                <input
                  type="email"
                  placeholder="e.g. billing@acme.com"
                  className={styles.textInput}
                  value={newClientEmail}
                  onChange={(e) => setNewClientEmail(e.target.value)}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Billing Address</label>
                <input
                  type="text"
                  placeholder="e.g. 100 Market St, San Francisco, CA"
                  className={styles.textInput}
                  value={newClientAddress}
                  onChange={(e) => setNewClientAddress(e.target.value)}
                />
              </div>

              <div className={styles.clientModalActions}>
                <button
                  type="button"
                  className={styles.btnModalCancel}
                  onClick={() => setIsNewClientOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.btnModalSave}
                  disabled={isCreatingClient || !newClientName.trim()}
                >
                  {isCreatingClient ? "Saving..." : "Add Client"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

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
