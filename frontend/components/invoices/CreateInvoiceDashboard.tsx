"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./CreateInvoiceDashboard.module.css";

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
  { label: "Mint Green", value: "#D1FAE5", bg: "#D1FAE5", border: "#A7F3D0" },
  { label: "Soft Blue", value: "#BFDBFE", bg: "#BFDBFE", border: "#93C5FD" },
  { label: "Soft Cream", value: "#FEF3C7", bg: "#FEF3C7", border: "#FDE68A" },
  { label: "Soft Lavender", value: "#E9D5FF", bg: "#E9D5FF", border: "#DDD6FE" },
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
  const [selectedClientId, setSelectedClientId] = useState<string>("client-1");
  const [invoiceNumber, setInvoiceNumber] = useState<string>("INV#16");
  const [issueDate, setIssueDate] = useState<string>("2026-11-01");
  const [dueDate, setDueDate] = useState<string>("2026-11-14");
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [taxPercent, setTaxPercent] = useState<number>(0);
  const [paymentTerms, setPaymentTerms] = useState<string>("Net 14 days");
  const [paymentMethod, setPaymentMethod] = useState<string>("Bank transfer");
  const [noteToClient, setNoteToClient] = useState<string>(
    "Thank you for trusting Jackson Studio with your brand."
  );

  // Customization State
  const [accentColor, setAccentColor] = useState<string>("#FFFFFF");
  const [fontFamily, setFontFamily] = useState<string>("Aclonica, sans-serif");
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [previewModalOpen, setPreviewModalOpen] = useState<boolean>(false);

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
    () => CLIENT_OPTIONS.find((c) => c.id === selectedClientId) ?? CLIENT_OPTIONS[0],
    [selectedClientId]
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

  function handleSaveDraft() {
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2500);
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
        <div className={styles.sidebarTop}>
          <Link href="/" className={styles.brand} aria-label="Invoice Studio Home">
            <span className={styles.brandMark}>JS</span>
            <span className={styles.brandName}>Logo</span>
          </Link>

          {/* Workspace Switcher */}
          <button className={styles.workspaceSelect} type="button">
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
          <div className={styles.navSection}>
            <p className={styles.navHeading}>DASHBOARD</p>
            <div className={styles.navLinks}>
              <Link href="/dashboard" className={styles.navLink}>
                <span aria-hidden="true">⊞</span>
                <span>Overview</span>
              </Link>
              <Link href="/dashboard" className={styles.navLink}>
                <span aria-hidden="true">📄</span>
                <span>Invoices</span>
                <span className={styles.navBadge}>12</span>
              </Link>
              <Link
                href="/create"
                className={`${styles.navLink} ${styles.navLinkActive}`}
              >
                <span aria-hidden="true">⊕</span>
                <span>Create Invoice</span>
              </Link>
              <Link href="/dashboard" className={styles.navLink}>
                <span aria-hidden="true">👥</span>
                <span>Clients</span>
              </Link>
              <Link href="/dashboard" className={styles.navLink}>
                <span aria-hidden="true">📋</span>
                <span>Templates</span>
              </Link>
            </div>
          </div>

          <div className={styles.navSection}>
            <p className={styles.navHeading}>PREFERENCES</p>
            <div className={styles.navLinks}>
              <Link href="/dashboard" className={styles.navLink}>
                <span aria-hidden="true">⚙</span>
                <span>Settings</span>
              </Link>
              <Link href="/dashboard" className={styles.navLink}>
                <span aria-hidden="true">❓</span>
                <span>Help &amp; Support</span>
              </Link>
            </div>
          </div>
        </div>

        <div className={styles.sidebarBottom}>
          {/* Quick Start Guide Card */}
          <div className={styles.guideCard}>
            <div className={styles.guideIcon}>✨</div>
            <h4>Quick Start Guide</h4>
            <p>Learn how to send your first invoice in a few minutes.</p>
            <Link href="/dashboard" className={styles.guideBtn}>
              <span>Open Guide</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          {/* User Profile */}
          <div className={styles.userCard}>
            <img
              src="/figma/dashboard/avatar.png"
              alt={userName}
              className={styles.userAvatar}
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
            <div className={styles.userCopy}>
              <p className={styles.userName}>{userName}</p>
              <p className={styles.userRole}>{userRole}</p>
            </div>
            <button className={styles.userOptions} type="button" aria-label="Account options">
              •••
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className={styles.main}>
        {/* Topbar */}
        <header className={styles.topbar}>
          <div className={styles.searchWrap}>
            <span className={styles.searchIcon} aria-hidden="true">
              🔍
            </span>
            <input
              id={searchInputId}
              type="text"
              placeholder="Search anything..."
              className={styles.searchInput}
            />
            <span className={styles.searchKbd}>⌘K</span>
          </div>

          <div className={styles.topbarActions}>
            <button className={styles.bellBtn} type="button" aria-label="Notifications">
              🔔
            </button>
            <button className={styles.profileMenu} type="button">
              <img
                src="/figma/dashboard/avatar.png"
                alt={userName}
                className={styles.profileImg}
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
              <span className={styles.profileName}>{userName}</span>
              <span aria-hidden="true">⌵</span>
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
              >
                <span aria-hidden="true">💾</span>
                <span>{isSaved ? "Saved!" : "Save Draft"}</span>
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
              Draft · {invoiceNumber} · {isSaved ? "Saved just now" : "Saved just now"}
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
                    <select
                      id="client-select"
                      className={styles.selectInput}
                      value={selectedClientId}
                      onChange={(e) => setSelectedClientId(e.target.value)}
                    >
                      {CLIENT_OPTIONS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className={styles.btnNewClient}
                      onClick={() => {
                        const name = prompt("Enter client name:");
                        if (name) {
                          const newC: ClientOption = {
                            id: "client-" + Date.now(),
                            name,
                            email: name.toLowerCase().replace(/\s+/g, "") + "@company.com",
                            address: "Custom Business Address",
                            initials: name.slice(0, 2).toUpperCase(),
                          };
                          CLIENT_OPTIONS.push(newC);
                          setSelectedClientId(newC.id);
                        }
                      }}
                    >
                      <span>+ New client</span>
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
                        id="issue-date"
                        type="date"
                        className={styles.dateInput}
                        value={issueDate}
                        onChange={(e) => setIssueDate(e.target.value)}
                      />
                      <span className={styles.calendarIcon} aria-hidden="true">
                        📅
                      </span>
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="due-date" className={styles.fieldLabel}>Due date</label>
                    <div className={styles.dateInputWrap}>
                      <input
                        id="due-date"
                        type="date"
                        className={styles.dateInput}
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                      />
                      <span className={styles.calendarIcon} aria-hidden="true">
                        📅
                      </span>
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
                          🗑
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
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="tax-select" className={styles.fieldLabel}>Tax</label>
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
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="payment-method-select" className={styles.fieldLabel}>Payment method</label>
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
                    className={styles.userOptions}
                    aria-label="Fullscreen preview"
                    onClick={() => setPreviewModalOpen(true)}
                  >
                    ⤢
                  </button>
                </div>

                {/* Miniature A4 Invoice Paper */}
                <div
                  className={styles.paperContainer}
                  style={{
                    backgroundColor: accentColor === "#FFFFFF" ? "#FFFFFF" : accentColor,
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

                  <div className={styles.paperMetaRow}>
                    <div>
                      <div className={styles.paperMetaLabel}>BILL TO</div>
                      <div className={styles.paperMetaVal}>{selectedClient.name}</div>
                      <div className={styles.paperMetaSub}>{selectedClient.email}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div className={styles.paperMetaLabel}>{invoiceNumber}</div>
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

                  {/* Footer note */}
                  {noteToClient ? (
                    <div className={styles.paperFooterNote}>{noteToClient}</div>
                  ) : null}
                </div>
              </section>

              {/* Card 2: Colors */}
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

                <p className={styles.typeSubtext}>
                  Choose how your invoice reads. Changes appear instantly in the preview.
                </p>
              </section>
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
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h2 style={{ margin: 0, fontSize: "18px", color: "var(--dash-ink)" }}>
                Full Invoice Preview
              </h2>
              <button
                type="button"
                className={styles.btnCancel}
                onClick={() => setPreviewModalOpen(false)}
              >
                Close ✕
              </button>
            </div>

            <div
              className={styles.paperContainer}
              style={{
                backgroundColor: accentColor,
                fontFamily: fontFamily,
                padding: "36px",
                fontSize: "13px",
              }}
            >
              <div className={styles.paperHeader}>
                <div className={styles.paperBrand}>
                  <h3 style={{ fontSize: "20px", margin: 0 }}>{workspaceName}</h3>
                  <p style={{ fontSize: "12px", color: "#71717a" }}>
                    Design with purpose.
                  </p>
                </div>
                <div style={{ fontSize: "22px", fontWeight: "800" }}>INVOICE</div>
              </div>

              <div
                className={styles.paperMetaRow}
                style={{ marginTop: "16px", paddingBottom: "16px" }}
              >
                <div>
                  <div className={styles.paperMetaLabel}>BILL TO</div>
                  <div style={{ fontSize: "14px", fontWeight: "600" }}>
                    {selectedClient.name}
                  </div>
                  <div style={{ fontSize: "12px", color: "#71717a" }}>
                    {selectedClient.email}
                  </div>
                  <div style={{ fontSize: "11px", color: "#a1a1aa" }}>
                    {selectedClient.address}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className={styles.paperMetaLabel}>{invoiceNumber}</div>
                  <div style={{ fontSize: "12px" }}>
                    Issued: {formatDate(issueDate)}
                  </div>
                  <div style={{ fontSize: "12px" }}>
                    Due: {formatDate(dueDate)}
                  </div>
                  <div style={{ fontSize: "11px", color: "#71717a" }}>
                    Terms: {paymentTerms} ({paymentMethod})
                  </div>
                </div>
              </div>

              <div className={styles.paperTable} style={{ marginTop: "12px" }}>
                <div
                  className={styles.paperTableHeader}
                  style={{ padding: "10px 12px", fontSize: "11px" }}
                >
                  <span>DESCRIPTION</span>
                  <span style={{ textAlign: "right" }}>AMOUNT</span>
                </div>
                {items.map((it) => (
                  <div
                    key={it.id}
                    className={styles.paperTableRow}
                    style={{ padding: "8px 12px", fontSize: "13px" }}
                  >
                    <span>{it.description || "Untitled item"}</span>
                    <strong>${((it.quantity * it.rate) || 0).toFixed(2)}</strong>
                  </div>
                ))}
              </div>

              <div
                className={styles.paperTotalRow}
                style={{ marginTop: "16px", paddingTop: "16px" }}
              >
                <span style={{ fontSize: "14px", fontWeight: "600" }}>
                  Total due
                </span>
                <span style={{ fontSize: "22px", fontWeight: "800" }}>
                  ${totalDue.toFixed(2)}
                </span>
              </div>

              {noteToClient ? (
                <div
                  className={styles.paperFooterNote}
                  style={{ fontSize: "11px", marginTop: "16px" }}
                >
                  {noteToClient}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
