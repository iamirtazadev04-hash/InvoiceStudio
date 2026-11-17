"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./SettingsDashboard.module.css";
import {
  fetchUserProfile,
  getStoredSettings,
  saveStoredSettings,
  DEFAULT_SETTINGS,
} from "../../lib/api/settings";
import UserAvatar from "../auth/UserAvatar";

export default function SettingsDashboard() {
  const router = useRouter();
  const searchInputId = useId();

  const [workspaceName, setWorkspaceName] = useState("My workspace");
  const [userName, setUserName] = useState("Account");
  const [userPhotoURL, setUserPhotoURL] = useState<string>();
  const [userRole, setUserRole] = useState("Member");

  // Form State
  const [fullName, setFullName] = useState(DEFAULT_SETTINGS.fullName);
  const [businessEmail, setBusinessEmail] = useState(DEFAULT_SETTINGS.businessEmail);
  const [country, setCountry] = useState(DEFAULT_SETTINGS.country);
  const [phone, setPhone] = useState(DEFAULT_SETTINGS.phoneNumber);

  const [timeZone, setTimeZone] = useState(DEFAULT_SETTINGS.timeZone);
  const [dateFormat, setDateFormat] = useState(DEFAULT_SETTINGS.dateFormat);

  const [currency, setCurrency] = useState(DEFAULT_SETTINGS.currency);
  const [paymentTerms, setPaymentTerms] = useState(DEFAULT_SETTINGS.paymentTerms);
  const [invoicePrefix, setInvoicePrefix] = useState(DEFAULT_SETTINGS.invoicePrefix);
  const [defaultTemplate, setDefaultTemplate] = useState(DEFAULT_SETTINGS.defaultTemplate);
  const [autoReminders, setAutoReminders] = useState(DEFAULT_SETTINGS.automaticReminders);

  const [savedNotice, setSavedNotice] = useState(false);

  // Load backend profile and persistent settings on mount
  useEffect(() => {
    let active = true;
    async function load() {
      // Load saved preferences
      const stored = getStoredSettings();
      if (active) {
        setFullName(stored.fullName);
        setBusinessEmail(stored.businessEmail);
        setCountry(stored.country);
        setPhone(stored.phoneNumber);
        setTimeZone(stored.timeZone);
        setDateFormat(stored.dateFormat);
        setCurrency(stored.currency);
        setPaymentTerms(stored.paymentTerms);
        setInvoicePrefix(stored.invoicePrefix);
        setDefaultTemplate(stored.defaultTemplate);
        setAutoReminders(stored.automaticReminders);
      }

      // Fetch user profile from backend
      try {
        const profile = await fetchUserProfile();
        if (active && profile) {
          if (profile.name) {
            setUserName(profile.name);
            setUserPhotoURL(profile.photoURL);
            setFullName((prev) =>
              !prev || prev === "Jackson Studio" ? profile.name! : prev,
            );
          }
          setUserRole(profile.organizationRole || "Member");
          setWorkspaceName(profile.organizationName || "My workspace");
          if (profile.email) {
            setBusinessEmail((prev) =>
              !prev || prev === "hello@jackson.studio" ? profile.email : prev,
            );
          }
        }
      } catch {
        // fallback to defaults
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    saveStoredSettings({
      fullName,
      businessEmail,
      country,
      phoneNumber: phone,
      timeZone,
      dateFormat,
      currency,
      paymentTerms,
      invoicePrefix,
      defaultTemplate,
      automaticReminders: autoReminders,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  }

  function handleDiscard() {
    setFullName(DEFAULT_SETTINGS.fullName);
    setBusinessEmail(DEFAULT_SETTINGS.businessEmail);
    setCountry(DEFAULT_SETTINGS.country);
    setPhone(DEFAULT_SETTINGS.phoneNumber);
    setTimeZone(DEFAULT_SETTINGS.timeZone);
    setDateFormat(DEFAULT_SETTINGS.dateFormat);
    setCurrency(DEFAULT_SETTINGS.currency);
    setPaymentTerms(DEFAULT_SETTINGS.paymentTerms);
    setInvoicePrefix(DEFAULT_SETTINGS.invoicePrefix);
    setDefaultTemplate(DEFAULT_SETTINGS.defaultTemplate);
    setAutoReminders(DEFAULT_SETTINGS.automaticReminders);
    saveStoredSettings(DEFAULT_SETTINGS);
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
                <Link
                  href="/settings"
                  className={`${styles.navLink} ${styles.navLinkActive}`}
                >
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
            <UserAvatar name={userName} photoURL={userPhotoURL} className={styles.profileAvatar} />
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
          <form onSubmit={handleSave}>
            {/* Page Header */}
            <div className={styles.pageHeader}>
              <div className={styles.titleArea}>
                <h1>Settings</h1>
                <p>Manage your profile, preferences, and invoice defaults.</p>
                <div className={styles.accentBar} aria-hidden="true" />
              </div>

              <div className={styles.headerActions}>
                <button
                  type="button"
                  className={styles.btnDiscard}
                  onClick={handleDiscard}
                >
                  Discard
                </button>
                <button type="submit" className={styles.btnSave}>
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M13.3334 4L6.00008 11.3333L2.66675 8"
                      stroke="#171615"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>Save Changes</span>
                </button>
              </div>
            </div>

            {/* Saved Toast Notice */}
            {savedNotice && (
              <div
                style={{
                  marginTop: "16px",
                  padding: "10px 16px",
                  borderRadius: "8px",
                  background: "rgba(34, 197, 94, 0.15)",
                  border: "1px solid rgba(34, 197, 94, 0.35)",
                  color: "#4ade80",
                  fontSize: "13px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <span>✓ Settings saved successfully!</span>
              </div>
            )}

            {/* Cards Stack */}
            <div className={styles.cardsStack} style={{ marginTop: "24px" }}>
              {/* Card 1: Your profile */}
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h2>Your profile</h2>
                  <p>Manage your personal details and account identity.</p>
                </div>

                <div className={styles.profileRowInCard}>
                  <div className={styles.profileIdentity}>
                    <UserAvatar name={userName} photoURL={userPhotoURL} className={styles.profilePhoto} />
                    <span className={styles.profileName}>{userName}</span>
                  </div>

                  <button
                    type="button"
                    className={styles.btnUploadLogo}
                    onClick={() => {
                      const input = document.createElement("input");
                      input.type = "file";
                      input.accept = "image/*";
                      input.click();
                    }}
                  >
                    <img
                      src="/figma/dashboard/import.svg"
                      alt=""
                      width="14"
                      height="14"
                    />
                    <span>Upload logo</span>
                  </button>
                </div>

                <div className={styles.formGrid2Col}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Full Name</label>
                    <input
                      type="text"
                      className={styles.textInput}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Business email</label>
                    <input
                      type="email"
                      className={styles.textInput}
                      value={businessEmail}
                      onChange={(e) => setBusinessEmail(e.target.value)}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Country</label>
                    <div className={styles.selectWrap}>
                      <select
                        className={styles.selectInput}
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                      >
                        <option value="United States">United States</option>
                        <option value="United Kingdom">United Kingdom</option>
                        <option value="Canada">Canada</option>
                        <option value="Australia">Australia</option>
                        <option value="Pakistan">Pakistan</option>
                        <option value="Germany">Germany</option>
                      </select>
                      <span className={styles.selectChevron}>⌵</span>
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Phone Number</label>
                    <input
                      type="text"
                      className={styles.textInput}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>
              </section>

              {/* Card 2: Workspace preferences */}
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h2>Workspace preferences</h2>
                </div>

                <div className={styles.formGrid1Col}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Time zone</label>
                    <div className={styles.selectWrap}>
                      <select
                        className={styles.selectInput}
                        value={timeZone}
                        onChange={(e) => setTimeZone(e.target.value)}
                      >
                        <option value="Pacific Time (UTC-08:00)">
                          Pacific Time (UTC-08:00)
                        </option>
                        <option value="Eastern Time (UTC-05:00)">
                          Eastern Time (UTC-05:00)
                        </option>
                        <option value="Greenwich Mean Time (UTC+00:00)">
                          Greenwich Mean Time (UTC+00:00)
                        </option>
                        <option value="Pakistan Standard Time (UTC+05:00)">
                          Pakistan Standard Time (UTC+05:00)
                        </option>
                      </select>
                      <span className={styles.selectChevron}>⌵</span>
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Date format</label>
                    <div className={styles.selectWrap}>
                      <select
                        className={styles.selectInput}
                        value={dateFormat}
                        onChange={(e) => setDateFormat(e.target.value)}
                      >
                        <option value="MMM DD, YYYY">MMM DD, YYYY</option>
                        <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                        <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                        <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                      </select>
                      <span className={styles.selectChevron}>⌵</span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Card 3: Invoice defaults */}
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h2>Invoice defaults</h2>
                  <p>
                    A head start for every new invoice. You can change these anytime.
                  </p>
                </div>

                <div className={styles.formGrid2Col}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Currency</label>
                    <div className={styles.selectWrap}>
                      <select
                        className={styles.selectInput}
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                      >
                        <option value="USD — US Dollar">USD — US Dollar</option>
                        <option value="EUR — Euro">EUR — Euro</option>
                        <option value="GBP — British Pound">GBP — British Pound</option>
                        <option value="CAD — Canadian Dollar">CAD — Canadian Dollar</option>
                        <option value="AUD — Australian Dollar">AUD — Australian Dollar</option>
                      </select>
                      <span className={styles.selectChevron}>⌵</span>
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Payment terms</label>
                    <div className={styles.selectWrap}>
                      <select
                        className={styles.selectInput}
                        value={paymentTerms}
                        onChange={(e) => setPaymentTerms(e.target.value)}
                      >
                        <option value="Net 14 days">Net 14 days</option>
                        <option value="Net 7 days">Net 7 days</option>
                        <option value="Net 30 days">Net 30 days</option>
                        <option value="Due on receipt">Due on receipt</option>
                      </select>
                      <span className={styles.selectChevron}>⌵</span>
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Invoice prefix</label>
                    <input
                      type="text"
                      className={styles.textInput}
                      value={invoicePrefix}
                      onChange={(e) => setInvoicePrefix(e.target.value)}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Default template</label>
                    <div className={styles.selectWrap}>
                      <select
                        className={styles.selectInput}
                        value={defaultTemplate}
                        onChange={(e) => setDefaultTemplate(e.target.value)}
                      >
                        <option value="Classic - Champagne">
                          Classic - Champagne
                        </option>
                        <option value="Minimal">Minimal</option>
                        <option value="Bold">Bold</option>
                        <option value="Studio">Studio</option>
                        <option value="Essential">Essential</option>
                        <option value="Executive">Executive</option>
                      </select>
                      <span className={styles.selectChevron}>⌵</span>
                    </div>
                  </div>
                </div>

                {/* Auto Reminders Toggle */}
                <div className={styles.toggleRow}>
                  <div className={styles.toggleCopy}>
                    <span className={styles.toggleTitle}>
                      Automatic payment reminders
                    </span>
                    <span className={styles.toggleSubtitle}>
                      Send a gentle reminder 3 days before and 3 days after the due date.
                    </span>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoReminders}
                    className={`${styles.toggleSwitch} ${
                      autoReminders ? styles.toggleSwitchActive : ""
                    }`}
                    onClick={() => setAutoReminders(!autoReminders)}
                  >
                    <span className={styles.toggleKnob} />
                  </button>
                </div>
              </section>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
