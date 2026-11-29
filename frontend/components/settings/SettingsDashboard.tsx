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
import WorkspaceSidebar from "../layout/WorkspaceSidebar";
import { useWorkspaceSidebarState } from "../layout/WorkspaceSidebarState";
import AppProfileMenu from "../layout/AppProfileMenu";
import { useConfirmation } from "../ui/ConfirmationProvider";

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

const CURRENCY_OPTIONS = [
  { code: "USD", label: "USD ($) — US Dollar" },
  { code: "PKR", label: "PKR (Rs) — Pakistani Rupee" },
  { code: "EUR", label: "EUR (€) — Euro" },
  { code: "GBP", label: "GBP (£) — British Pound" },
  { code: "INR", label: "INR (₹) — Indian Rupee" },
  { code: "CAD", label: "CAD ($) — Canadian Dollar" },
  { code: "AUD", label: "AUD ($) — Australian Dollar" },
  { code: "AED", label: "AED (د.إ) — UAE Dirham" },
  { code: "SAR", label: "SAR (﷼) — Saudi Riyal" },
  { code: "JPY", label: "JPY (¥) — Japanese Yen" },
  { code: "CNY", label: "CNY (¥) — Chinese Yuan" },
  { code: "CHF", label: "CHF (Fr) — Swiss Franc" },
  { code: "SGD", label: "SGD ($) — Singapore Dollar" },
  { code: "NZD", label: "NZD ($) — New Zealand Dollar" },
  { code: "BRL", label: "BRL (R$) — Brazilian Real" },
  { code: "ZAR", label: "ZAR (R) — South African Rand" },
];

const FIELD_LIMITS = {
  businessName: 100,
  businessEmail: 320,
  phone: 20,
  address: 200,
  taxId: 20,
  invoicePrefix: 10,
  defaultNotes: 500,
} as const;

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

function sanitizePhone(value: string): string {
  return value.replace(/[^\d+\-().\s]/g, "").slice(0, FIELD_LIMITS.phone);
}

function sanitizePrefix(value: string): string {
  return value.replace(/[^A-Za-z0-9-]/g, "").slice(0, FIELD_LIMITS.invoicePrefix);
}

function sanitizeTaxId(value: string): string {
  return value.replace(/[^A-Za-z0-9-]/g, "").slice(0, FIELD_LIMITS.taxId);
}

function validateForm(form: SettingsForm): Record<string, string> {
  const errors: Record<string, string> = {};
  const businessName = form.businessName.trim();
  const businessEmail = form.businessEmail.trim();
  const phone = form.phone.trim();
  const taxId = form.taxId.trim();
  const prefix = form.invoicePrefix.trim();
  const percent = form.taxRatePercent.trim();

  if (!businessName) errors.businessName = "Business name is required.";
  else if (businessName.length > FIELD_LIMITS.businessName) errors.businessName = `Business name must be ${FIELD_LIMITS.businessName} characters or fewer.`;
  if (businessEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessEmail)) {
    errors.businessEmail = "Enter a valid email address.";
  }
  if (businessEmail.length > FIELD_LIMITS.businessEmail) errors.businessEmail = `Email address must be ${FIELD_LIMITS.businessEmail} characters or fewer.`;
  if (phone && !/^[+()\-\s\d.]+$/.test(phone)) {
    errors.phone = "Phone number can only contain digits, spaces, +, -, (, ), and periods.";
  } else if (phone && phone.replace(/\D/g, "").length < 7) {
    errors.phone = "Enter a valid phone number.";
  }
  if (phone.length > FIELD_LIMITS.phone) errors.phone = `Phone number must be ${FIELD_LIMITS.phone} characters or fewer.`;
  if (form.address.trim().length > FIELD_LIMITS.address) errors.address = `Address must be ${FIELD_LIMITS.address} characters or fewer.`;
  if (taxId && !/^[A-Za-z0-9-]+$/.test(taxId)) {
    errors.taxId = "Tax ID can only contain letters, digits, and hyphens.";
  }
  if (taxId.length > FIELD_LIMITS.taxId) errors.taxId = `Tax ID must be ${FIELD_LIMITS.taxId} characters or fewer.`;
  if (!/^[A-Z]{3}$/.test(form.currency)) {
    errors.currency = "Use a three-letter currency code, for example USD.";
  }
  if (percent === "") errors.taxRatePercent = "Enter a value between 0 and 100.";
  else if (!/^\d+(\.\d{1,4})?$/.test(percent) || Number(percent) < 0 || Number(percent) > 100) {
    errors.taxRatePercent = "Enter a value between 0 and 100.";
  }
  if (prefix && !/^[A-Za-z0-9-]+$/.test(prefix)) {
    errors.invoicePrefix = "Prefix can only contain letters, digits, and hyphens.";
  }
  if (prefix.length > FIELD_LIMITS.invoicePrefix) errors.invoicePrefix = `Prefix must be ${FIELD_LIMITS.invoicePrefix} characters or fewer.`;
  if (form.defaultNotes.trim().length > FIELD_LIMITS.defaultNotes) errors.defaultNotes = `Notes must be ${FIELD_LIMITS.defaultNotes} characters or fewer.`;
  return errors;
}

export default function SettingsDashboard() {
  const router = useRouter();
  const confirm = useConfirmation();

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
  const { isCollapsed: sidebarCollapsed, toggleCollapsed: toggleSidebarCollapsed } = useWorkspaceSidebarState();
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

  const [form, setForm] = useState<SettingsForm>(EMPTY_FORM);
  const [savedForm, setSavedForm] = useState<SettingsForm>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pageLoading, setPageLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const normalizedRole = userRole.toLowerCase();
  const readOnly = !normalizedRole.includes("owner") && !normalizedRole.includes("admin");
  const isDirty = JSON.stringify(form) !== JSON.stringify(savedForm);

  const workspaceInfo = useMemo(
    () => formatWorkspaceDisplay(workspaceName, userName),
    [workspaceName, userName],
  );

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

  function setField(name: keyof SettingsForm, value: string) {
    let nextValue = value;
    if (name === "phone") nextValue = sanitizePhone(value);
    if (name === "invoicePrefix") nextValue = sanitizePrefix(value);
    if (name === "taxId") nextValue = sanitizeTaxId(value);
    if (name === "businessName") nextValue = value.slice(0, FIELD_LIMITS.businessName);
    if (name === "address") nextValue = value.slice(0, FIELD_LIMITS.address);
    if (name === "defaultNotes") nextValue = value.slice(0, FIELD_LIMITS.defaultNotes);
    if (name === "businessEmail") nextValue = value.slice(0, FIELD_LIMITS.businessEmail);

    setForm((prev) => {
      const next = { ...prev, [name]: nextValue };
      setFieldErrors((prevErrors) => {
        const errors = { ...prevErrors };
        const fieldValidation = validateForm(next);
        if (fieldValidation[name]) errors[name] = fieldValidation[name];
        else delete errors[name];
        return errors;
      });
      return next;
    });
  }

  function blockNonNumericTaxKeys(event: React.KeyboardEvent<HTMLInputElement>) {
    if (["e", "E", "+", "-"].includes(event.key)) event.preventDefault();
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

  async function confirmDiscardUnsavedChanges(): Promise<boolean> {
    if (!isDirty) return true;
    return confirm({
      title: "Discard unsaved changes?",
      message: "Your settings edits will be lost.",
      confirmLabel: "Discard changes",
      tone: "danger",
    });
  }

  async function handleDiscard() {
    if (!await confirmDiscardUnsavedChanges()) return;
    setForm(savedForm);
    setFieldErrors({});
    setErrorMessage(null);
    setSavedNotice(false);
  }

  async function handleSidebarNavigate(event: React.MouseEvent<HTMLAnchorElement>, href: string) {
    if (href === "/settings") {
      setMobileNavigationOpen(false);
      return;
    }
    if (!isDirty) {
      setMobileNavigationOpen(false);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (!await confirmDiscardUnsavedChanges()) return;
    setMobileNavigationOpen(false);
    router.push(href);
  }

  return (
    <div className={`app-dashboard-shell dashboard-page ${styles.dashboard}${sidebarCollapsed ? " is-sidebar-collapsed" : ""}`}>
      <WorkspaceSidebar
        isCollapsed={sidebarCollapsed}
        isMobileOpen={mobileNavigationOpen}
        workspaceInitials={workspaceInfo.initials}
        workspaceName={workspaceInfo.name}
        userName={formatOwnerName(userName || "—")}
        userRole={userRole}
        userPhotoURL={userPhotoURL}
        onToggleCollapsed={toggleSidebarCollapsed}
        onCloseMobile={() => setMobileNavigationOpen(false)}
        onOpenGuide={() => router.push("/dashboard")}
        onNavigate={handleSidebarNavigate}
      />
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
              onClick={() => setMobileNavigationOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>
            <NotificationBell className="dash-notification" />
            <AppProfileMenu
              triggerClassName="dash-account"
              avatarClassName="dash-account-avatar"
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
                    <input id="business-name" type="text" className={styles.textInput} value={form.businessName} disabled={readOnly || isSaving} maxLength={FIELD_LIMITS.businessName} onChange={(event) => setField("businessName", event.target.value)} aria-describedby="business-name-hint" />
                    <span id="business-name-hint" style={{ fontSize: "11px", color: "#81786e" }}>{form.businessName.length}/{FIELD_LIMITS.businessName}</span>
                    {fieldError("businessName")}
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="business-email">Business email</label>
                    <input id="business-email" type="email" className={styles.textInput} value={form.businessEmail} disabled={readOnly || isSaving} maxLength={FIELD_LIMITS.businessEmail} onChange={(event) => setField("businessEmail", event.target.value)} />
                    {fieldError("businessEmail")}
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="business-phone">Phone number</label>
                    <input id="business-phone" type="tel" inputMode="tel" autoComplete="tel" className={styles.textInput} value={form.phone} disabled={readOnly || isSaving} maxLength={FIELD_LIMITS.phone} onChange={(event) => setField("phone", event.target.value)} aria-describedby="business-phone-hint" />
                    <span id="business-phone-hint" style={{ fontSize: "11px", color: "#81786e" }}>{form.phone.length}/{FIELD_LIMITS.phone}</span>
                    {fieldError("phone")}
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="business-tax-id">Tax ID</label>
                    <input id="business-tax-id" type="text" className={styles.textInput} value={form.taxId} disabled={readOnly || isSaving} maxLength={FIELD_LIMITS.taxId} onChange={(event) => setField("taxId", event.target.value)} aria-describedby="business-tax-id-hint" />
                    <span id="business-tax-id-hint" style={{ fontSize: "11px", color: "#81786e" }}>{form.taxId.length}/{FIELD_LIMITS.taxId}</span>
                    {fieldError("taxId")}
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="business-address">Address</label>
                    <input id="business-address" type="text" className={styles.textInput} value={form.address} disabled={readOnly || isSaving} maxLength={FIELD_LIMITS.address} onChange={(event) => setField("address", event.target.value)} aria-describedby="business-address-hint" />
                    <span id="business-address-hint" style={{ fontSize: "11px", color: "#81786e" }}>{form.address.length}/{FIELD_LIMITS.address}</span>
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
                        {CURRENCY_OPTIONS.map((option) => (
                          <option key={option.code} value={option.code}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <span className={styles.selectChevron}>⌵</span>
                    </div>
                    {fieldError("currency")}
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="default-tax-rate">Default tax rate (%)</label>
                    <input id="default-tax-rate" type="number" min="0" max="100" step="0.01" inputMode="decimal" className={styles.textInput} value={form.taxRatePercent} disabled={readOnly || isSaving} onKeyDown={blockNonNumericTaxKeys} onChange={(event) => setField("taxRatePercent", event.target.value)} />
                    {fieldError("taxRatePercent")}
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="invoice-prefix">Invoice prefix</label>
                    <input id="invoice-prefix" type="text" className={styles.textInput} value={form.invoicePrefix} disabled={readOnly || isSaving} maxLength={FIELD_LIMITS.invoicePrefix} onChange={(event) => setField("invoicePrefix", event.target.value)} aria-describedby="invoice-prefix-hint" />
                    <span id="invoice-prefix-hint" style={{ fontSize: "11px", color: "#81786e" }}>{form.invoicePrefix.length}/{FIELD_LIMITS.invoicePrefix}</span>
                    {fieldError("invoicePrefix")}
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel} htmlFor="default-notes">Default notes</label>
                    <textarea id="default-notes" className={styles.textInput} style={{ height: "auto", minHeight: "88px", padding: "10px 14px" }} value={form.defaultNotes} disabled={readOnly || isSaving} maxLength={FIELD_LIMITS.defaultNotes} onChange={(event) => setField("defaultNotes", event.target.value)} aria-describedby="default-notes-hint" />
                    <span id="default-notes-hint" style={{ fontSize: "11px", color: "#81786e" }}>{form.defaultNotes.length}/{FIELD_LIMITS.defaultNotes}</span>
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
