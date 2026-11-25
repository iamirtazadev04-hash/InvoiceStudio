"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./SettingsDashboard.module.css";
import {
  fetchUserProfile,
  updateOrganizationName,
  type UserProfile,
} from "../../lib/api/settings";
import { clearAuthSession, getCachedAuthUser, restoreAuthSession } from "../../lib/auth/auth-api";
import { formatWorkspaceDisplay, formatOwnerName } from "../../lib/utils/workspace";
import {
  getSettings,
  SessionExpiredError,
  updateSettings,
  type WorkspaceSettingsData,
} from "../../services/settings";
import UserAvatar from "../auth/UserAvatar";
import NotificationBell from "../notifications/NotificationBell";
import BrandLogo from "../ui/BrandLogo";
import AppProfileMenu from "../layout/AppProfileMenu";
import SignOutButton from "../layout/SignOutButton";

type SettingsForm = {
  businessName: string;
  businessEmail: string;
  phone: string;
  address: string;
  taxId: string;
  currency: string;
  taxRatePercent: string;
  invoicePrefix: string;
  defaultNotes: string;
};

const EMPTY_FORM: SettingsForm = {
  businessName: "",
  businessEmail: "",
  phone: "",
  address: "",
  taxId: "",
  currency: "USD",
  taxRatePercent: "0",
  invoicePrefix: "",
  defaultNotes: "",
};

function formFromSettings(settings: WorkspaceSettingsData, businessName: string): SettingsForm {
  const rate = settings.defaultTaxRate ?? 0;
  return {
    businessName: businessName,
    businessEmail: settings.email ?? "",
    phone: settings.phone ?? "",
    address: settings.address ?? "",
    taxId: settings.taxId ?? "",
    currency: settings.defaultCurrency ?? "USD",
    taxRatePercent: String(Number((rate * 100).toFixed(4))),
    invoicePrefix: settings.invoicePrefix ?? "",
    defaultNotes: settings.defaultNotes ?? "",
  };
}

function percentToFraction(value: string): number {
  const percent = Number(value);
  return Math.round((percent / 100 + Number.EPSILON) * 1_000_000) / 1_000_000;
}

function validateForm(form: SettingsForm): Record<string, string> {
  const errors: Record<string, string> = {};
  const businessName = form.businessName.trim();
  const businessEmail = form.businessEmail.trim();
  const percent = form.taxRatePercent.trim();

  if (!businessName) errors.businessName = "Business name is required.";
  else if (businessName.length > 160) errors.businessName = "Business name is too long.";
  if (businessEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessEmail)) {
    errors.businessEmail = "Enter a valid email address.";
  }
  if (businessEmail.length > 320) errors.businessEmail = "Email address is too long.";
  if (form.phone.trim().length > 50) errors.phone = "Phone number is too long.";
  if (form.address.trim().length > 4000) errors.address = "Address is too long.";
  if (form.taxId.trim().length > 100) errors.taxId = "Tax ID is too long.";
  if (!/^[A-Z]{3}$/.test(form.currency)) {
    errors.currency = "Use a three-letter currency code, for example USD.";
  }
  if (!/^\d+(\.\d{1,4})?$/.test(percent) || Number(percent) > 100) {
    errors.taxRatePercent = "Enter a tax rate from 0 to 100, for example 20.";
  }
  if (form.invoicePrefix.trim().length > 32) errors.invoicePrefix = "Prefix is too long.";
  if (form.defaultNotes.trim().length > 4000) errors.defaultNotes = "Notes are too long.";
  return errors;
}

export default function SettingsDashboard() {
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
  const [organizationId, setOrganizationId] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

  const [form, setForm] = useState<SettingsForm>(EMPTY_FORM);
  const [savedForm, setSavedForm] = useState<SettingsForm>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pageLoading, setPageLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      setSidebarCollapsed(localStorage.getItem("invoicestudio_sidebar_collapsed") === "1");
    } catch {
      setSidebarCollapsed(false);
    }
  }, []);

  function toggleSidebarCollapsed() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("invoicestudio_sidebar_collapsed", next ? "1" : "0");
      } catch {
        setSidebarCollapsed(next);
      }
      return next;
    });
  }

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      const session = await restoreAuthSession();
      if (!session) {
        clearAuthSession();
        router.replace("/login");
        return;
      }

      const [settingsRes, profileRes] = await Promise.allSettled([
        getSettings(controller.signal),
        fetchUserProfile(),
      ]);
      if (!active || controller.signal.aborted) return;

      let settings: WorkspaceSettingsData = {};
      if (settingsRes.status === "fulfilled") {
        settings = settingsRes.value;
      } else if (settingsRes.reason instanceof SessionExpiredError) {
        router.replace("/login");
        return;
      } else {
        setErrorMessage(
          settingsRes.reason instanceof Error
            ? settingsRes.reason.message
            : "Could not load settings.",
        );
      }

      let orgName = "";
      if (profileRes.status === "fulfilled" && profileRes.value) {
        const profile: UserProfile = profileRes.value;
        orgName = profile.organizationName ?? "";
        if (profile.name) setUserName(profile.name);
        if (profile.photoURL) setUserPhotoURL(profile.photoURL);
        setUserRole(profile.organizationRole ?? "");
        setOrganizationId(profile.organizationId ?? "");
        setWorkspaceName(orgName);
      }

      const nextForm = formFromSettings(settings, orgName);
      setForm(nextForm);
      setSavedForm(nextForm);
      setPageLoading(false);
    }

    load().catch((error: unknown) => {
      if (!active) return;
      setErrorMessage(error instanceof Error ? error.message : "Could not load settings.");
      setPageLoading(false);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [router]);

  const normalizedRole = userRole.toLowerCase();
  const readOnly = !normalizedRole.includes("owner") && !normalizedRole.includes("admin");
  const isDirty = JSON.stringify(form) !== JSON.stringify(savedForm);

  const workspaceInfo = useMemo(
    () => formatWorkspaceDisplay(workspaceName, userName),
    [workspaceName, userName],
  );

  function setField(name: keyof SettingsForm, value: string) {
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
  }

  function fieldError(name: keyof SettingsForm) {
    if (!fieldErrors[name]) return null;
    return (
      <span style={{ color: "#f87171", fontSize: "11.5px" }} role="alert">
        {fieldErrors[name]}
      </span>
    );
  }

  async function save() {
    if (readOnly || isSaving) return;
    const errors = validateForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setErrorMessage(null);
    setSavedNotice(false);
    setIsSaving(true);

    try {
      const businessName = form.businessName.trim();
      let finalBusinessName = savedForm.businessName;
      if (organizationId && businessName !== savedForm.businessName) {
        finalBusinessName = await updateOrganizationName(organizationId, businessName);
        setWorkspaceName(finalBusinessName);
        setSavedForm((prev) => ({ ...prev, businessName: finalBusinessName }));
      }

      const response = await updateSettings({
        email: form.businessEmail.trim() || null,
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        taxId: form.taxId.trim() || null,
        defaultCurrency: form.currency,
        defaultTaxRate: percentToFraction(form.taxRatePercent.trim() || "0"),
        invoicePrefix: form.invoicePrefix.trim() || null,
        defaultNotes: form.defaultNotes.trim() || null,
      });

      const nextForm = formFromSettings(response, finalBusinessName);
      setForm(nextForm);
      setSavedForm(nextForm);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        clearAuthSession();
        router.replace("/login");
        return;
      }
      setErrorMessage(error instanceof Error ? error.message : "Could not save settings.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    await save();
  }

  function handleDiscard() {
    setForm(savedForm);
    setFieldErrors({});
    setErrorMessage(null);
    setSavedNotice(false);
  }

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
                <Link onClick={() => setMobileNavigationOpen(false)} href="/clients" className={styles.navLink} title="Clients">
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
                <Link onClick={() => setMobileNavigationOpen(false)} href="/settings" className={`${styles.navLink} ${styles.navLinkActive}`} title="Settings">
                  <img src="/figma/dashboard/nav-settings.svg" alt="" className={styles.navIcon} />
                  <span>Settings</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/help" className={styles.navLink} title="Help &amp; Support">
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
            <UserAvatar name={userName || "—"} photoURL={userPhotoURL} className={styles.profileAvatar} />
            <div className={styles.profileCopy}>
              <strong title={userName || "—"}>{formatOwnerName(userName)}</strong>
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
              name={userName || "—"}
              photoURL={userPhotoURL}
            />
          </div>
        </header>

        <div className={styles.content}>
          <form onSubmit={handleSave}>
            <div className={styles.pageHeader}>
              <div className={styles.titleArea}>
                <h1>Settings</h1>
                <p>Manage your business details and invoice defaults.</p>
                <div className={styles.accentBar} aria-hidden="true" />
              </div>
              <div className={styles.headerActions}>
                <button type="button" className={styles.btnDiscard} onClick={handleDiscard} disabled={isSaving || !isDirty}>
                  Discard
                </button>
                <button type="submit" className={styles.btnSave} disabled={isSaving || pageLoading || readOnly}>
                  {isSaving ? (
                    <span>Saving...</span>
                  ) : (
                    <>
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                        <path d="M13.3334 4L6.00008 11.3333L2.66675 8" stroke="#171615" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {pageLoading ? (
              <div className={styles.skeletonWrap} role="status" aria-label="Loading settings">
                <div className={styles.skeletonCard}>
                  <span className={styles.skeletonLine} style={{ width: "38%" }} />
                  <span className={styles.skeletonLine} style={{ width: "72%" }} />
                  <span className={styles.skeletonLine} style={{ width: "60%" }} />
                  <span className={styles.skeletonLine} style={{ width: "80%" }} />
                </div>
                <div className={styles.skeletonCard}>
                  <span className={styles.skeletonLine} style={{ width: "30%" }} />
                  <span className={styles.skeletonLine} style={{ width: "66%" }} />
                  <span className={styles.skeletonLine} style={{ width: "54%" }} />
                </div>
              </div>
            ) : null}

            {!pageLoading && readOnly ? (
              <div
                role="alert"
                style={{
                  marginTop: "16px",
                  padding: "10px 16px",
                  borderRadius: "8px",
                  background: "rgba(245, 158, 11, 0.12)",
                  border: "1px solid rgba(245, 158, 11, 0.35)",
                  color: "#fbbf24",
                  fontSize: "13px",
                }}
              >
                This workspace is read-only for your role. You can view settings but cannot save changes.
              </div>
            ) : null}

            {savedNotice ? (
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
                <span>Settings saved successfully.</span>
              </div>
            ) : null}

            {errorMessage ? (
              <div
                role="alert"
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
                <span>{errorMessage}</span>
                <button type="button" onClick={() => void save()} style={{ background: "transparent", border: "none", color: "#fca5a5", cursor: "pointer", textDecoration: "underline" }}>
                  Retry
                </button>
              </div>
            ) : null}

            {!pageLoading && (
              <div className={styles.cardsStack} style={{ marginTop: "24px" }}>
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h2>Business details</h2>
                  <p>The business name is shared with Templates branding.</p>
                </div>

                <div className={styles.profileRowInCard}>
                  <div className={styles.profileIdentity}>
                    <UserAvatar name={userName || "—"} photoURL={userPhotoURL} className={styles.profilePhoto} />
                    <span className={styles.profileName}>{userName || "—"}</span>
                  </div>
                </div>

                <div className={styles.formGrid2Col}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="business-name">Business name</label>
                    <input id="business-name" type="text" className={styles.textInput} value={form.businessName} disabled={readOnly || isSaving} onChange={(event) => setField("businessName", event.target.value)} />
                    {fieldError("businessName")}
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="business-email">Business email</label>
                    <input id="business-email" type="email" className={styles.textInput} value={form.businessEmail} disabled={readOnly || isSaving} onChange={(event) => setField("businessEmail", event.target.value)} />
                    {fieldError("businessEmail")}
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="business-phone">Phone number</label>
                    <input id="business-phone" type="text" className={styles.textInput} value={form.phone} disabled={readOnly || isSaving} onChange={(event) => setField("phone", event.target.value)} />
                    {fieldError("phone")}
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="business-tax-id">Tax ID</label>
                    <input id="business-tax-id" type="text" className={styles.textInput} value={form.taxId} disabled={readOnly || isSaving} onChange={(event) => setField("taxId", event.target.value)} />
                    {fieldError("taxId")}
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="business-address">Address</label>
                    <input id="business-address" type="text" className={styles.textInput} value={form.address} disabled={readOnly || isSaving} onChange={(event) => setField("address", event.target.value)} />
                    {fieldError("address")}
                  </div>
                </div>
              </section>

              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h2>Invoice defaults</h2>
                  <p>A head start for every new invoice. You can change these anytime.</p>
                </div>

                <div className={styles.formGrid2Col}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="default-currency">Currency</label>
                    <div className={styles.selectWrap}>
                      <select id="default-currency" className={styles.selectInput} value={form.currency} disabled={readOnly || isSaving} onChange={(event) => setField("currency", event.target.value)}>
                        <option value="USD">USD — US Dollar</option>
                        <option value="EUR">EUR — Euro</option>
                        <option value="GBP">GBP — British Pound</option>
                        <option value="CAD">CAD — Canadian Dollar</option>
                        <option value="AUD">AUD — Australian Dollar</option>
                      </select>
                      <span className={styles.selectChevron}>⌵</span>
                    </div>
                    {fieldError("currency")}
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="default-tax-rate">Default tax rate (%)</label>
                    <input id="default-tax-rate" type="number" min="0" max="100" step="0.0001" className={styles.textInput} value={form.taxRatePercent} disabled={readOnly || isSaving} onChange={(event) => setField("taxRatePercent", event.target.value)} />
                    {fieldError("taxRatePercent")}
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="invoice-prefix">Invoice prefix</label>
                    <input id="invoice-prefix" type="text" className={styles.textInput} value={form.invoicePrefix} disabled={readOnly || isSaving} onChange={(event) => setField("invoicePrefix", event.target.value)} />
                    {fieldError("invoicePrefix")}
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="default-notes">Default notes</label>
                    <textarea id="default-notes" className={styles.textInput} style={{ height: "auto", minHeight: "88px", padding: "10px 14px" }} value={form.defaultNotes} disabled={readOnly || isSaving} onChange={(event) => setField("defaultNotes", event.target.value)} />
                    {fieldError("defaultNotes")}
                  </div>
                </div>
              </section>
              </div>
            )}
          </form>
        </div>
      </main>
    </div>
  );
}
