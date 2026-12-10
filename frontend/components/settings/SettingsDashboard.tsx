"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./SettingsDashboard.module.css";
import ui from "./SettingsContent.module.css";
import { COUNTRIES } from "../../lib/countries";
import { GALLERY_LAYOUTS, GALLERY_THEMES, DEFAULT_GALLERY_TEMPLATE_ID } from "../../lib/invoice/galleryTemplates";
import {
  DEFAULT_PREFERENCES,
  readPreferences,
  writePreferences,
  type LocalPreferences,
} from "../../lib/settings/preferences";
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
import { useToast } from "../ui/ToastProvider";

type SettingsForm = LocalPreferences & {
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
  ...DEFAULT_PREFERENCES,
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

const DATE_FORMATS = ["MMM DD, YYYY", "DD MMM YYYY", "MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"];
const PAYMENT_TERMS = ["Due on receipt", "Net 14 days", "Net 30 days", "Net 60 days"];
const TIME_ZONES = [
  ["America/Los_Angeles", "Pacific Time (UTC−08:00)"],
  ["America/Denver", "Mountain Time (UTC−07:00)"],
  ["America/Chicago", "Central Time (UTC−06:00)"],
  ["America/New_York", "Eastern Time (UTC−05:00)"],
  ["America/Sao_Paulo", "Brasilia Time (UTC−03:00)"],
  ["Europe/London", "London (UTC+00:00)"],
  ["Europe/Berlin", "Central European Time (UTC+01:00)"],
  ["Africa/Johannesburg", "South Africa Time (UTC+02:00)"],
  ["Asia/Riyadh", "Arabia Time (UTC+03:00)"],
  ["Asia/Dubai", "Gulf Time (UTC+04:00)"],
  ["Asia/Karachi", "Pakistan Time (UTC+05:00)"],
  ["Asia/Kolkata", "India Time (UTC+05:30)"],
  ["Asia/Singapore", "Singapore Time (UTC+08:00)"],
  ["Asia/Tokyo", "Japan Time (UTC+09:00)"],
  ["Australia/Sydney", "Sydney (UTC+10:00)"],
] as const;
const TEMPLATE_OPTIONS = GALLERY_LAYOUTS.flatMap((layout) =>
  GALLERY_THEMES.map((theme) => ({ id: `gallery-${layout.id}-${theme.slug}`, label: `${layout.style} · ${theme.name}` })),
);
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

/** The country whose calling code starts the number, preferring the one already chosen. */
function countryForPhone(phone: string, current: string): string {
  const compact = phone.replace(/[^\d+]/g, "");
  if (!compact.startsWith("+")) return current;
  const matches = COUNTRIES.filter((country) => compact.startsWith(country.dialCode)).sort(
    (a, b) => b.dialCode.length - a.dialCode.length || Number(b.iso2 === "US") - Number(a.iso2 === "US"),
  );
  if (!matches.length) return current;
  const sameCode = matches.filter((country) => country.dialCode === matches[0].dialCode);
  return sameCode.some((country) => country.iso2 === current) ? current : matches[0].iso2;
}

/** Crops the picture to a small square so it fits in browser storage. */
async function readSquarePhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const size = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 192;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not read the picture.");
  context.drawImage(bitmap, (bitmap.width - size) / 2, (bitmap.height - size) / 2, size, size, 0, 0, 192, 192);
  return canvas.toDataURL("image/jpeg", 0.85);
}

const CHEVRON = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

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
    ...DEFAULT_PREFERENCES,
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
  const showToast = useToast();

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
      let orgId = "";
      if (profileRes.status === "fulfilled" && profileRes.value) {
        const profile: UserProfile = profileRes.value;
        orgName = profile.organizationName ?? "";
        if (profile.name) setUserName(profile.name);
        if (profile.photoURL) setUserPhotoURL(profile.photoURL);
        setUserRole(profile.organizationRole ?? "");
        orgId = profile.organizationId ?? "";
        setOrganizationId(orgId);
        setWorkspaceName(orgName);
      }

      const preferences = readPreferences(orgId);
      const nextForm = {
        ...formFromSettings(settings, orgName),
        ...preferences,
        country: countryForPhone(settings.phone ?? "", preferences.country),
      };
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
    if (name === "country") {
      const dialCode = COUNTRIES.find((country) => country.iso2 === value)?.dialCode ?? "";
      const previous = COUNTRIES.find((country) => country.iso2 === form.country)?.dialCode ?? "";
      const national = form.phone.startsWith(previous) ? form.phone.slice(previous.length).trim() : form.phone.replace(/^\+\d+\s*/, "");
      setForm((prev) => ({ ...prev, country: value, phone: national ? `${dialCode} ${national}`.slice(0, FIELD_LIMITS.phone) : "" }));
      return;
    }

    setForm((prev) => {
      const next = { ...prev, [name]: nextValue };
      if (name === "phone") next.country = countryForPhone(nextValue, prev.country);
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
      <span className={ui.fieldError} role="alert">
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

      const preferences: LocalPreferences = {
        country: form.country,
        timeZone: form.timeZone,
        dateFormat: form.dateFormat,
        paymentTerms: form.paymentTerms,
        templateKey: form.templateKey,
        photo: form.photo,
      };
      writePreferences(organizationId, preferences);
      const nextForm = { ...formFromSettings(response, finalBusinessName), ...preferences };
      setForm(nextForm);
      setSavedForm(nextForm);
      showToast("Settings saved successfully.", { type: "success" });
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        clearAuthSession();
        router.replace("/login");
        return;
      }
      const message = error instanceof Error ? error.message : "Could not save settings.";
      setErrorMessage(message);
      showToast(message, { type: "error" });
    } finally {
      setIsSaving(false);
    }
  }

  const photoInputRef = useRef<HTMLInputElement>(null);

  async function handlePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      showToast("Choose a PNG, JPG or WebP picture.", { type: "error" });
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      showToast("The picture must be 2 MB or smaller.", { type: "error" });
      return;
    }
    try {
      const photo = await readSquarePhoto(file);
      setForm((prev) => ({ ...prev, photo }));
    } catch {
      showToast("Could not read that picture.", { type: "error" });
    }
  }

  function textField(name: keyof SettingsForm, label: string, id: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) {
    return (
      <div className={ui.field}>
        <label htmlFor={id}>{label}</label>
        <input id={id} className={ui.input} value={form[name]} disabled={readOnly || isSaving} aria-invalid={Boolean(fieldErrors[name])} onChange={(event) => setField(name, event.target.value)} {...extra} />
        {fieldError(name)}
      </div>
    );
  }

  function selectField(name: keyof SettingsForm, label: string, id: string, options: readonly (readonly [string, string])[]) {
    return (
      <div className={ui.field}>
        <label htmlFor={id}>{label}</label>
        <div className={ui.selectWrap}>
          <select id={id} className={ui.input} value={form[name]} disabled={readOnly || isSaving} onChange={(event) => setField(name, event.target.value)}>
            {options.map(([value, text]) => (
              <option key={value} value={value}>{text}</option>
            ))}
          </select>
          {CHEVRON}
        </div>
        {fieldError(name)}
      </div>
    );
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
    if (!isDirty || !await confirmDiscardUnsavedChanges()) return;
    setForm(savedForm);
    setFieldErrors({});
    setErrorMessage(null);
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
    showToast("Settings changes discarded.", { type: "info" });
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

        <div className={ui.content}>
          <form onSubmit={handleSave} noValidate>
            <div className={ui.pageHeader}>
              <div>
                <h1>Settings</h1>
                <p>The details that make {workspaceName || "your workspace"} yours.</p>
              </div>
              <div className={ui.actions}>
                <button type="button" className={ui.discard} onClick={handleDiscard} disabled={isSaving || !isDirty}>
                  Discard
                </button>
                <button type="submit" className={ui.save} disabled={isSaving || pageLoading || readOnly}>
                  {isSaving ? (
                    "Saving..."
                  ) : (
                    <>
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                        <path d="M13.3334 4L6.00008 11.3333L2.66675 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      Save Changes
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
                </div>
              </div>
            ) : null}

            {!pageLoading && readOnly ? (
              <div role="alert" className={ui.notice}>
                This workspace is read-only for your role. You can view settings but cannot save changes.
              </div>
            ) : null}

            {errorMessage ? (
              <div role="alert" className={ui.error}>
                {errorMessage}
                <button type="button" onClick={() => void save()}>Retry</button>
              </div>
            ) : null}

            {!pageLoading && (
              <div className={ui.stack}>
                <section className={ui.card}>
                  <h2>Your profile</h2>
                  <p className={ui.subtitle}>Manage your personal details and account identity.</p>

                  <div className={ui.profile}>
                    <div className={ui.identity}>
                      <UserAvatar name={userName || "—"} photoURL={form.photo || userPhotoURL} className={ui.photo} />
                      <span>{userName || "—"}</span>
                    </div>
                    <input ref={photoInputRef} type="file" accept="image/png,image/jpeg,image/webp" className={ui.fileInput} onChange={handlePhoto} />
                    <button type="button" className={ui.photoButton} disabled={readOnly || isSaving} onClick={() => photoInputRef.current?.click()}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
                      </svg>
                      <span>Profile photo</span>
                    </button>
                  </div>

                  <div className={ui.grid}>
                    {textField("businessName", "Business name", "business-name", { maxLength: FIELD_LIMITS.businessName, autoComplete: "organization" })}
                    {textField("businessEmail", "Business email", "business-email", { type: "email", maxLength: FIELD_LIMITS.businessEmail })}
                    {selectField("country", "Country", "business-country", [["", "Select a country"], ...COUNTRIES.map((country) => [country.iso2, country.name] as const)])}
                    {textField("phone", "Phone Number", "business-phone", { type: "tel", inputMode: "tel", maxLength: FIELD_LIMITS.phone, placeholder: "+1 (854) 392-1068" })}
                  </div>
                </section>

                <section className={ui.card}>
                  <h2>Workspace preferences</h2>
                  <p className={ui.subtitle}>Saved on this device. Invoice dates don’t use these yet.</p>
                  <div className={`${ui.grid} ${ui.single} ${ui.cardGrid}`}>
                    {selectField("timeZone", "Time zone", "time-zone", TIME_ZONES)}
                    {selectField("dateFormat", "Date format", "date-format", DATE_FORMATS.map((format) => [format, format] as const))}
                  </div>
                </section>

                <section className={ui.card}>
                  <h2>Invoice defaults</h2>
                  <p className={ui.subtitle}>A head start for every new invoice. You can change these anytime.</p>
                  <div className={`${ui.grid} ${ui.cardGrid}`}>
                    {selectField("currency", "Currency", "default-currency", CURRENCY_OPTIONS.map((option) => [option.code, option.label] as const))}
                    {selectField("paymentTerms", "Payment terms", "payment-terms", PAYMENT_TERMS.map((term) => [term, term] as const))}
                    {textField("invoicePrefix", "Invoice prefix", "invoice-prefix", { maxLength: FIELD_LIMITS.invoicePrefix, placeholder: "INV" })}
                    {selectField("templateKey", "Default template", "default-template", [
                      ["", TEMPLATE_OPTIONS.find((option) => option.id === DEFAULT_GALLERY_TEMPLATE_ID)?.label ?? "Classic"],
                      ...TEMPLATE_OPTIONS.filter((option) => option.id !== DEFAULT_GALLERY_TEMPLATE_ID).map((option) => [option.id, option.label] as const),
                    ])}
                  </div>
                  <div className={ui.reminders}>
                    <div>
                      <strong>Automatic payment reminders</strong>
                      <span>Send a gentle reminder 3 days before and 3 days after the due date. Not available yet.</span>
                    </div>
                    <button type="button" role="switch" aria-checked={false} aria-label="Automatic payment reminders" className={ui.switch} disabled />
                  </div>
                </section>

                <details className={`${ui.card} ${ui.more}`} open={Boolean(fieldErrors.taxId || fieldErrors.taxRatePercent || fieldErrors.address || fieldErrors.defaultNotes) || undefined}>
                  <summary>More invoice details</summary>
                  <div className={`${ui.grid} ${ui.cardGrid}`}>
                    {textField("address", "Address", "business-address", { maxLength: FIELD_LIMITS.address })}
                    {textField("taxId", "Tax ID", "business-tax-id", { maxLength: FIELD_LIMITS.taxId })}
                    {textField("taxRatePercent", "Default tax rate (%)", "default-tax-rate", { type: "number", min: 0, max: 100, step: 0.01, inputMode: "decimal", onKeyDown: blockNonNumericTaxKeys })}
                    <div className={ui.field}>
                      <label htmlFor="default-notes">Default notes</label>
                      <textarea id="default-notes" className={ui.input} value={form.defaultNotes} disabled={readOnly || isSaving} maxLength={FIELD_LIMITS.defaultNotes} aria-invalid={Boolean(fieldErrors.defaultNotes)} onChange={(event) => setField("defaultNotes", event.target.value)} />
                      {fieldError("defaultNotes")}
                    </div>
                  </div>
                </details>
              </div>
            )}
          </form>
        </div>
      </main>
    </div>
  );
}
