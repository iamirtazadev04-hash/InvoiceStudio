"use client";

import { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./SettingsDashboard.module.css";
import { fetchUserProfile } from "../../lib/api/settings";
import { formatWorkspaceDisplay } from "../../lib/utils/workspace";
import {
  getSettings,
  updateSettings,
  type WorkspaceSettingsData,
} from "../../services/settings";
import UserAvatar from "../auth/UserAvatar";
import NotificationBell from "../notifications/NotificationBell";
import BrandLogo from "../ui/BrandLogo";

export default function SettingsDashboard() {
  const router = useRouter();
  const searchInputId = useId();

  const [workspaceName, setWorkspaceName] = useState("");
  const [userName, setUserName] = useState("");
  const [userPhotoURL, setUserPhotoURL] = useState<string>();
  const [userRole, setUserRole] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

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

  // Form State
  const [fullName, setFullName] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [country, setCountry] = useState("United States");
  const [phone, setPhone] = useState("");

  const [timeZone, setTimeZone] = useState("Pacific Time (UTC-08:00)");
  const [dateFormat, setDateFormat] = useState("MMM DD, YYYY");

  const [currency, setCurrency] = useState("USD — US Dollar");
  const [paymentTerms, setPaymentTerms] = useState("Net 14 days");
  const [invoicePrefix, setInvoicePrefix] = useState("");
  const [defaultTemplate, setDefaultTemplate] = useState("Classic - Champagne");
  const [autoReminders, setAutoReminders] = useState(true);

  const [pageLoading, setPageLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Load backend profile and database settings on mount
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [settingsRes, profileRes] = await Promise.allSettled([
          getSettings(),
          fetchUserProfile(),
        ]);

        if (!active) return;

        if (settingsRes.status === "fulfilled" && settingsRes.value) {
          const s = settingsRes.value;
          if (s.businessName) setFullName(s.businessName);
          if (s.email) setBusinessEmail(s.email);
          if (s.phone) setPhone(s.phone);
          if (s.defaultCurrency) setCurrency(s.defaultCurrency);
          if (s.invoicePrefix) setInvoicePrefix(s.invoicePrefix);
        }

        if (profileRes.status === "fulfilled" && profileRes.value) {
          const profile = profileRes.value;
          if (profile.name) {
            setUserName(profile.name);
            setUserPhotoURL(profile.photoURL);
            setFullName((prev) => (!prev ? profile.name! : prev));
          }
          setUserRole(profile.organizationRole ?? "");
          setWorkspaceName(profile.organizationName ?? "");
          if (profile.email) {
            setBusinessEmail((prev) => (!prev ? profile.email : prev));
          }
        }
      } catch (err) {
        if (active) {
          setErrorMessage(err instanceof Error ? err.message : "Failed to load settings");
        }
      } finally {
        if (active) setPageLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setSavedNotice(false);
    setErrorMessage(null);

    try {
      await updateSettings({
        businessName: fullName.trim() || null,
        email: businessEmail.trim() || null,
        phone: phone.trim() || null,
        defaultCurrency: currency || null,
        invoicePrefix: invoicePrefix.trim() || null,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setIsSaving(false);
    }
  }

  function handleDiscard() {
    setFullName("");
    setBusinessEmail("");
    setPhone("");
    setInvoicePrefix("");
    setErrorMessage(null);
  }

  const workspaceInfo = useMemo(() => {
    return formatWorkspaceDisplay(workspaceName, userName);
  }, [workspaceName, userName]);

  return (
    <div className={`${styles.dashboard}${sidebarCollapsed ? ` ${styles.dashboardCollapsed}` : ""}`}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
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
            <span className={styles.chevronUpDown} aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m7 15 5 5 5-5" />
                <path d="m7 9 5-5 5 5" />
              </svg>
            </span>
          </button>

          {/* Nav Groups */}
          <div className={styles.navGroups}>
            <div className={styles.navGroup}>
              <p className={styles.navHeading}>DASHBOARD</p>
              <div className={styles.navList}>
                <Link href="/dashboard" className={styles.navLink} title="Dashboard">
                  <img src="/figma/dashboard/nav-dashboard.svg" alt="" className={styles.navIcon} />
                  <span>Dashboard</span>
                </Link>
                <Link href="/create" className={styles.navLink} title="Create Invoice">
                  <img
                    src="/figma/dashboard/nav-create.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Create Invoice</span>
                </Link>
                <Link href="/clients" className={styles.navLink} title="Clients">
                  <img
                    src="/figma/dashboard/nav-clients.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Clients</span>
                </Link>
                <Link href="/templates" className={styles.navLink} title="Templates">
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
                  title="Settings"
                >
                  <img
                    src="/figma/dashboard/nav-settings.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Settings</span>
                </Link>
                <Link href="/help" className={styles.navLink} title="Help &amp; Support">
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
            <UserAvatar name={userName || "—"} photoURL={userPhotoURL} className={styles.profileAvatar} />
            <div className={styles.profileCopy}>
              <strong>{userName || "—"}</strong>
              <small>{userRole || "—"}</small>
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
            <NotificationBell className={styles.bellBtn} iconClassName={styles.bellIcon} />
            <button
              type="button"
              className={styles.profileMenu}
              onClick={() => router.push("/login")}
            >
              <UserAvatar name={userName || "—"} photoURL={userPhotoURL} className={styles.profileMenuAvatar} />
              <span>{userName || "—"}</span>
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
                  disabled={isSaving}
                >
                  Discard
                </button>
                <button type="submit" className={styles.btnSave} disabled={isSaving || pageLoading}>
                  {isSaving ? (
                    <span>Saving...</span>
                  ) : (
                    <>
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
                    </>
                  )}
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

            {/* Error Toast Notice */}
            {errorMessage && (
              <div
                style={{
                  marginTop: "16px",
                  padding: "10px 16px",
                  borderRadius: "8px",
                  background: "rgba(239, 68, 68, 0.15)",
                  border: "1px solid rgba(239, 68, 68, 0.35)",
                  color: "#f87171",
                  fontSize: "13px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <span>⚠ {errorMessage}</span>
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
                    <UserAvatar name={userName || "—"} photoURL={userPhotoURL} className={styles.profilePhoto} />
                    <span className={styles.profileName}>{userName || "—"}</span>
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
