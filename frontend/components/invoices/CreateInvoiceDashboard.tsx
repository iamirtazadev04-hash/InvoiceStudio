"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "./CreateInvoiceDashboard.module.css";
import { createClient, listClients, type BackendClient } from "../../lib/api/clients";
import {
  createInvoice,
  forwardInvoice,
  getInvoice,
  getNextInvoiceNumber,
  getPublicLink,
  InvoiceApiError,
  updateInvoice,
  type InvoiceDetail,
  type InvoiceSummary,
} from "../../lib/api/invoices";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { invoiceSchema, type InvoiceFormValues } from "../../lib/validations/invoice";
import { getValidAccessToken, getCachedAuthUser, restoreAuthSession } from "../../lib/auth/auth-api";
import { fetchUserProfile } from "../../lib/api/settings";
import { getSettings } from "../../services/settings";
import { formatWorkspaceDisplay, formatOwnerName } from "../../lib/utils/workspace";
import NotificationBell from "../notifications/NotificationBell";
import WorkspaceSidebar from "../layout/WorkspaceSidebar";
import { useWorkspaceSidebarState } from "../layout/WorkspaceSidebarState";
import AppProfileMenu from "../layout/AppProfileMenu";
import { calculateInvoice } from "../../lib/invoice/calculations";
import { compareIsoDates, isValidIsoDate } from "../../lib/invoice/dateInput";
import {
  getInvoiceFontPreset,
  INVOICE_FONT_PRESETS,
  invoiceThemeStyle,
  isInvoiceTemplateId,
  presetForTemplate,
  resolveInvoiceTheme,
} from "../../lib/invoice/theme";
import {
  getTemplateField,
  getTemplateSchema,
  hasTemplateField,
  validateTemplateFieldValues,
} from "../../lib/invoice/templateSchemas";
import type { Invoice } from "../../lib/invoice/types";
import { formatCurrencyAmount, currencySymbol, SUPPORTED_CURRENCIES } from "../../lib/format/currency";
import InvoicePreview from "./InvoicePreview";
import { createEmailShareUrl, createInvoiceShareContent } from "./invoiceSharing";
import InvoiceDatePicker from "./InvoiceDatePicker";
import { useConfirmation } from "../ui/ConfirmationProvider";
import { CreateInvoiceSkeleton } from "../ui/Skeleton";
import { useToast } from "../ui/ToastProvider";

interface ClientOption {
  id: string;
  name: string;
  email: string;
  address: string;
  phone?: string;
  company?: string;
  country?: string;
  initials: string;
}

interface CountryOption {
  name: string;
  iso2: string;
  dialCode: string;
}

interface ItemRow {
  id: string;
  description: string;
  subDescription?: string;
  quantity: number;
  rate: number;
  discountType?: "NONE" | "PERCENTAGE" | "FIXED";
  discountValue?: number;
  taxRate?: number;
}

type InvoiceSource = "backend" | "local";

function isUuid(value: string): boolean {
  return /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value);
}

function makeLocalId(): string {
  return globalThis.crypto.randomUUID();
}

function countryFlag(iso2: string): string {
  return String.fromCodePoint(...iso2.toUpperCase().split("").map((letter) => 127397 + letter.charCodeAt(0)));
}

function dateInputValue(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value.slice(0, 10) : parsed.toISOString().slice(0, 10);
}

function readLocalInvoice(id: string): InvoiceDetail | null {
  try {
    const raw = localStorage.getItem("invoicestudio_local_invoices");
    const invoices: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(invoices)) return null;
    const invoice = invoices.find((item) =>
      typeof item === "object" && item !== null && "id" in item && item.id === id,
    ) as (InvoiceSummary & Record<string, unknown>) | undefined;
    if (!invoice) return null;
    const total = Number(invoice.totalAmount ?? 0);
    return {
      ...invoice,
      clientId: typeof invoice.clientId === "string" ? invoice.clientId : null,
      issuedAt: typeof invoice.issuedAt === "string" ? invoice.issuedAt : new Date().toISOString(),
      dueAt: typeof invoice.dueAt === "string" ? invoice.dueAt : new Date(Date.now() + 14 * 86400000).toISOString(),
      items: Array.isArray(invoice.items)
        ? invoice.items as InvoiceDetail["items"]
        : [{ description: invoice.clientName || "Invoice item", quantity: 1, unitPrice: total }],
    } as InvoiceDetail;
  } catch {
    return null;
  }
}

const EMPTY_CLIENT: ClientOption = {
  id: "",
  name: "",
  email: "",
  address: "",
  phone: "",
  company: "",
  initials: "",
};

const MAX_ITEM_NAME_LENGTH = 100;
const MAX_SUBDESCRIPTION_LENGTH = 150;
const MAX_NOTES_LENGTH = 500;
const MAX_ADDRESS_LENGTH = 4000;

const COUNTRIES: CountryOption[] = [
  { name: "Afghanistan", iso2: "AF", dialCode: "+93" },
  { name: "Albania", iso2: "AL", dialCode: "+355" },
  { name: "Algeria", iso2: "DZ", dialCode: "+213" },
  { name: "Andorra", iso2: "AD", dialCode: "+376" },
  { name: "Angola", iso2: "AO", dialCode: "+244" },
  { name: "Antigua and Barbuda", iso2: "AG", dialCode: "+1268" },
  { name: "Argentina", iso2: "AR", dialCode: "+54" },
  { name: "Armenia", iso2: "AM", dialCode: "+374" },
  { name: "Australia", iso2: "AU", dialCode: "+61" },
  { name: "Austria", iso2: "AT", dialCode: "+43" },
  { name: "Azerbaijan", iso2: "AZ", dialCode: "+994" },
  { name: "Bahamas", iso2: "BS", dialCode: "+1242" },
  { name: "Bahrain", iso2: "BH", dialCode: "+973" },
  { name: "Bangladesh", iso2: "BD", dialCode: "+880" },
  { name: "Barbados", iso2: "BB", dialCode: "+1246" },
  { name: "Belarus", iso2: "BY", dialCode: "+375" },
  { name: "Belgium", iso2: "BE", dialCode: "+32" },
  { name: "Belize", iso2: "BZ", dialCode: "+501" },
  { name: "Benin", iso2: "BJ", dialCode: "+229" },
  { name: "Bhutan", iso2: "BT", dialCode: "+975" },
  { name: "Bolivia", iso2: "BO", dialCode: "+591" },
  { name: "Bosnia and Herzegovina", iso2: "BA", dialCode: "+387" },
  { name: "Botswana", iso2: "BW", dialCode: "+267" },
  { name: "Brazil", iso2: "BR", dialCode: "+55" },
  { name: "Brunei", iso2: "BN", dialCode: "+673" },
  { name: "Bulgaria", iso2: "BG", dialCode: "+359" },
  { name: "Burkina Faso", iso2: "BF", dialCode: "+226" },
  { name: "Burundi", iso2: "BI", dialCode: "+257" },
  { name: "Cabo Verde", iso2: "CV", dialCode: "+238" },
  { name: "Cambodia", iso2: "KH", dialCode: "+855" },
  { name: "Cameroon", iso2: "CM", dialCode: "+237" },
  { name: "Canada", iso2: "CA", dialCode: "+1" },
  { name: "Central African Republic", iso2: "CF", dialCode: "+236" },
  { name: "Chad", iso2: "TD", dialCode: "+235" },
  { name: "Chile", iso2: "CL", dialCode: "+56" },
  { name: "China", iso2: "CN", dialCode: "+86" },
  { name: "Colombia", iso2: "CO", dialCode: "+57" },
  { name: "Comoros", iso2: "KM", dialCode: "+269" },
  { name: "Congo", iso2: "CG", dialCode: "+242" },
  { name: "Costa Rica", iso2: "CR", dialCode: "+506" },
  { name: "Croatia", iso2: "HR", dialCode: "+385" },
  { name: "Cuba", iso2: "CU", dialCode: "+53" },
  { name: "Cyprus", iso2: "CY", dialCode: "+357" },
  { name: "Czech Republic", iso2: "CZ", dialCode: "+420" },
  { name: "Denmark", iso2: "DK", dialCode: "+45" },
  { name: "Djibouti", iso2: "DJ", dialCode: "+253" },
  { name: "Dominica", iso2: "DM", dialCode: "+1767" },
  { name: "Dominican Republic", iso2: "DO", dialCode: "+1849" },
  { name: "Ecuador", iso2: "EC", dialCode: "+593" },
  { name: "Egypt", iso2: "EG", dialCode: "+20" },
  { name: "El Salvador", iso2: "SV", dialCode: "+503" },
  { name: "Equatorial Guinea", iso2: "GQ", dialCode: "+240" },
  { name: "Eritrea", iso2: "ER", dialCode: "+291" },
  { name: "Estonia", iso2: "EE", dialCode: "+372" },
  { name: "Eswatini", iso2: "SZ", dialCode: "+268" },
  { name: "Ethiopia", iso2: "ET", dialCode: "+251" },
  { name: "Fiji", iso2: "FJ", dialCode: "+679" },
  { name: "Finland", iso2: "FI", dialCode: "+358" },
  { name: "France", iso2: "FR", dialCode: "+33" },
  { name: "Gabon", iso2: "GA", dialCode: "+241" },
  { name: "Gambia", iso2: "GM", dialCode: "+220" },
  { name: "Georgia", iso2: "GE", dialCode: "+995" },
  { name: "Germany", iso2: "DE", dialCode: "+49" },
  { name: "Ghana", iso2: "GH", dialCode: "+233" },
  { name: "Greece", iso2: "GR", dialCode: "+30" },
  { name: "Grenada", iso2: "GD", dialCode: "+1473" },
  { name: "Guatemala", iso2: "GT", dialCode: "+502" },
  { name: "Guinea", iso2: "GN", dialCode: "+224" },
  { name: "Guyana", iso2: "GY", dialCode: "+592" },
  { name: "Haiti", iso2: "HT", dialCode: "+509" },
  { name: "Honduras", iso2: "HN", dialCode: "+504" },
  { name: "Hungary", iso2: "HU", dialCode: "+36" },
  { name: "Iceland", iso2: "IS", dialCode: "+354" },
  { name: "India", iso2: "IN", dialCode: "+91" },
  { name: "Indonesia", iso2: "ID", dialCode: "+62" },
  { name: "Iran", iso2: "IR", dialCode: "+98" },
  { name: "Iraq", iso2: "IQ", dialCode: "+964" },
  { name: "Ireland", iso2: "IE", dialCode: "+353" },
  { name: "Israel", iso2: "IL", dialCode: "+972" },
  { name: "Italy", iso2: "IT", dialCode: "+39" },
  { name: "Jamaica", iso2: "JM", dialCode: "+1876" },
  { name: "Japan", iso2: "JP", dialCode: "+81" },
  { name: "Jordan", iso2: "JO", dialCode: "+962" },
  { name: "Kazakhstan", iso2: "KZ", dialCode: "+7" },
  { name: "Kenya", iso2: "KE", dialCode: "+254" },
  { name: "Kuwait", iso2: "KW", dialCode: "+965" },
  { name: "Kyrgyzstan", iso2: "KG", dialCode: "+996" },
  { name: "Laos", iso2: "LA", dialCode: "+856" },
  { name: "Latvia", iso2: "LV", dialCode: "+371" },
  { name: "Lebanon", iso2: "LB", dialCode: "+961" },
  { name: "Lesotho", iso2: "LS", dialCode: "+266" },
  { name: "Liberia", iso2: "LR", dialCode: "+231" },
  { name: "Libya", iso2: "LY", dialCode: "+218" },
  { name: "Liechtenstein", iso2: "LI", dialCode: "+423" },
  { name: "Lithuania", iso2: "LT", dialCode: "+370" },
  { name: "Luxembourg", iso2: "LU", dialCode: "+352" },
  { name: "Madagascar", iso2: "MG", dialCode: "+261" },
  { name: "Malawi", iso2: "MW", dialCode: "+265" },
  { name: "Malaysia", iso2: "MY", dialCode: "+60" },
  { name: "Maldives", iso2: "MV", dialCode: "+960" },
  { name: "Mali", iso2: "ML", dialCode: "+223" },
  { name: "Malta", iso2: "MT", dialCode: "+356" },
  { name: "Mauritania", iso2: "MR", dialCode: "+222" },
  { name: "Mauritius", iso2: "MU", dialCode: "+230" },
  { name: "Mexico", iso2: "MX", dialCode: "+52" },
  { name: "Moldova", iso2: "MD", dialCode: "+373" },
  { name: "Monaco", iso2: "MC", dialCode: "+377" },
  { name: "Mongolia", iso2: "MN", dialCode: "+976" },
  { name: "Montenegro", iso2: "ME", dialCode: "+382" },
  { name: "Morocco", iso2: "MA", dialCode: "+212" },
  { name: "Mozambique", iso2: "MZ", dialCode: "+258" },
  { name: "Myanmar", iso2: "MM", dialCode: "+95" },
  { name: "Namibia", iso2: "NA", dialCode: "+264" },
  { name: "Nepal", iso2: "NP", dialCode: "+977" },
  { name: "Netherlands", iso2: "NL", dialCode: "+31" },
  { name: "New Zealand", iso2: "NZ", dialCode: "+64" },
  { name: "Nicaragua", iso2: "NI", dialCode: "+505" },
  { name: "Niger", iso2: "NE", dialCode: "+227" },
  { name: "Nigeria", iso2: "NG", dialCode: "+234" },
  { name: "North Korea", iso2: "KP", dialCode: "+850" },
  { name: "North Macedonia", iso2: "MK", dialCode: "+389" },
  { name: "Norway", iso2: "NO", dialCode: "+47" },
  { name: "Oman", iso2: "OM", dialCode: "+968" },
  { name: "Pakistan", iso2: "PK", dialCode: "+92" },
  { name: "Palestine", iso2: "PS", dialCode: "+970" },
  { name: "Panama", iso2: "PA", dialCode: "+507" },
  { name: "Papua New Guinea", iso2: "PG", dialCode: "+675" },
  { name: "Paraguay", iso2: "PY", dialCode: "+595" },
  { name: "Peru", iso2: "PE", dialCode: "+51" },
  { name: "Philippines", iso2: "PH", dialCode: "+63" },
  { name: "Poland", iso2: "PL", dialCode: "+48" },
  { name: "Portugal", iso2: "PT", dialCode: "+351" },
  { name: "Qatar", iso2: "QA", dialCode: "+974" },
  { name: "Romania", iso2: "RO", dialCode: "+40" },
  { name: "Russia", iso2: "RU", dialCode: "+7" },
  { name: "Rwanda", iso2: "RW", dialCode: "+250" },
  { name: "Saudi Arabia", iso2: "SA", dialCode: "+966" },
  { name: "Senegal", iso2: "SN", dialCode: "+221" },
  { name: "Serbia", iso2: "RS", dialCode: "+381" },
  { name: "Seychelles", iso2: "SC", dialCode: "+248" },
  { name: "Sierra Leone", iso2: "SL", dialCode: "+232" },
  { name: "Singapore", iso2: "SG", dialCode: "+65" },
  { name: "Slovakia", iso2: "SK", dialCode: "+421" },
  { name: "Slovenia", iso2: "SI", dialCode: "+386" },
  { name: "Somalia", iso2: "SO", dialCode: "+252" },
  { name: "South Africa", iso2: "ZA", dialCode: "+27" },
  { name: "South Korea", iso2: "KR", dialCode: "+82" },
  { name: "Spain", iso2: "ES", dialCode: "+34" },
  { name: "Sri Lanka", iso2: "LK", dialCode: "+94" },
  { name: "Sudan", iso2: "SD", dialCode: "+249" },
  { name: "Sweden", iso2: "SE", dialCode: "+46" },
  { name: "Switzerland", iso2: "CH", dialCode: "+41" },
  { name: "Syria", iso2: "SY", dialCode: "+963" },
  { name: "Taiwan", iso2: "TW", dialCode: "+886" },
  { name: "Tajikistan", iso2: "TJ", dialCode: "+992" },
  { name: "Tanzania", iso2: "TZ", dialCode: "+255" },
  { name: "Thailand", iso2: "TH", dialCode: "+66" },
  { name: "Togo", iso2: "TG", dialCode: "+228" },
  { name: "Trinidad and Tobago", iso2: "TT", dialCode: "+1868" },
  { name: "Tunisia", iso2: "TN", dialCode: "+216" },
  { name: "Turkey", iso2: "TR", dialCode: "+90" },
  { name: "Turkmenistan", iso2: "TM", dialCode: "+993" },
  { name: "Uganda", iso2: "UG", dialCode: "+256" },
  { name: "Ukraine", iso2: "UA", dialCode: "+380" },
  { name: "United Arab Emirates", iso2: "AE", dialCode: "+971" },
  { name: "United Kingdom", iso2: "GB", dialCode: "+44" },
  { name: "United States", iso2: "US", dialCode: "+1" },
  { name: "Uruguay", iso2: "UY", dialCode: "+598" },
  { name: "Uzbekistan", iso2: "UZ", dialCode: "+998" },
  { name: "Vatican City", iso2: "VA", dialCode: "+379" },
  { name: "Venezuela", iso2: "VE", dialCode: "+58" },
  { name: "Vietnam", iso2: "VN", dialCode: "+84" },
  { name: "Yemen", iso2: "YE", dialCode: "+967" },
  { name: "Zambia", iso2: "ZM", dialCode: "+260" },
  { name: "Zimbabwe", iso2: "ZW", dialCode: "+263" },
];

const PAYMENT_TERMS = [
  { label: "Due on receipt", days: 0 },
  { label: "Net 14 days", days: 14 },
  { label: "Net 30 days", days: 30 },
  { label: "Net 60 days", days: 60 },
] as const;

const PAYMENT_METHODS = ["Bank transfer", "Credit card", "Stripe", "PayPal", "Cash"] as const;
const STANDARD_TAX_RATES = [0, 5, 10, 18];

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

const ACCENT_COLORS = [
  { label: "Ink", value: "#26231F", bg: "#26231F", border: "#514B43" },
  { label: "Forest", value: "#315C45", bg: "#315C45", border: "#4D8064" },
  { label: "Blue", value: "#215A8A", bg: "#215A8A", border: "#4981AF" },
  { label: "Amber", value: "#805500", bg: "#805500", border: "#A67C2B" },
  { label: "Violet", value: "#68429A", bg: "#68429A", border: "#8A6BB4" },
];

type ItemValidation = { description?: string; quantity?: string; rate?: string; discountValue?: string };

function clampMoney(value: number, max = 1_000_000_000): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, value));
}

function normalizeMoneyInput(raw: string, max = 1_000_000_000, maxDecimals = 2): number {
  const cleaned = raw.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
  const [whole, fraction] = cleaned.split(".");
  const capped = fraction === undefined ? undefined : fraction.slice(0, maxDecimals);
  const numeric = Number(`${whole || "0"}${capped ? `.${capped}` : ""}`);
  return clampMoney(Number.isFinite(numeric) ? numeric : 0, max);
}

function formatMoneyField(value: number): string {
  return value > 0 ? value.toFixed(2) : "";
}

function normalizePhoneInput(raw: string, country: CountryOption | undefined): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) return `+${digits}`.slice(0, 16);
  if (!country) return trimmed.slice(0, 24);
  return `${country.dialCode}${digits}`.slice(0, 16);
}

function phoneErrorMessage(phone: string, wasInternational: boolean, country: CountryOption | undefined): string | undefined {
  if (!phone.trim()) return undefined;
  if (!/^\+[1-9]\d{1,14}$/.test(phone)) {
    return country && !wasInternational
      ? "Enter a valid number after the selected country code."
      : "Select a country or use +country code.";
  }
  return undefined;
}

function normalizeNotes(value: string): string {
  return value.replace(/[ \t]+(?=\n)/g, "").replace(/\n{3,}/g, "\n\n").slice(0, MAX_NOTES_LENGTH);
}

function addDaysIso(iso: string, days: number): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) date.setTime(Date.now());
  date.setDate(date.getDate() + days);
  return date.toISOString().split("T")[0];
}

function formatDisplayMoney(value: number, currency: string): string {
  return formatCurrencyAmount(value, currency);
}

function validateItem(item: ItemRow): ItemValidation {
  const errors: ItemValidation = {};
  if (!item.description.trim()) errors.description = "Item name is required";
  if (!Number.isFinite(item.quantity) || item.quantity < 1) errors.quantity = "Qty must be at least 1";
  if (item.rate < 0) errors.rate = "Rate cannot be negative";
  const discountValue = item.discountValue ?? 0;
  if (discountValue < 0) errors.discountValue = "Discount cannot be negative";
  return errors;
}

interface CustomSelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  id: string;
  ariaLabel: string;
  ariaLabelledBy?: string;
  value: string;
  placeholder?: string;
  isPlaceholder?: boolean;
  isError?: boolean;
  variant?: "default" | "pill";
  options: readonly CustomSelectOption[];
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelect: (value: string) => void;
  onBlur?: () => void;
}

function CustomSelect({
  id,
  ariaLabel,
  ariaLabelledBy,
  value,
  placeholder,
  isPlaceholder = false,
  isError = false,
  variant = "default",
  options,
  open,
  onToggle,
  onClose,
  onSelect,
  onBlur,
}: CustomSelectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find((option) => option.value === value);
  const displayLabel = selectedOption?.label ?? (placeholder || value);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        onClose();
        onBlur?.();
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose, onBlur]);

  return (
    <div
      className={`${styles.customSelectWrap} ${variant === "pill" ? styles.customSelectWrapPill : ""}`}
      ref={rootRef}
    >
      <button
        id={id}
        type="button"
        className={`${variant === "pill" ? styles.customSelectPillTrigger : styles.customSelectTrigger} ${isPlaceholder ? styles.selectInputPlaceholder : ""} ${open ? styles.customSelectTriggerOpen : ""} ${isError ? styles.inputError : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabelledBy ? undefined : ariaLabel}
        aria-labelledby={ariaLabelledBy}
        onClick={onToggle}
      >
        <span className={styles.customSelectValue}>{displayLabel}</span>
        <svg
          className={`${styles.customSelectChevron} ${open ? styles.customSelectChevronOpen : ""}`}
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {open ? (
        <div
          className={`${styles.customSelectMenu} ${variant === "pill" ? styles.customSelectMenuPill : ""}`}
          role="listbox"
          aria-label={ariaLabel}
        >
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <button
                type="button"
                key={option.value}
                role="option"
                aria-selected={isSelected}
                className={`${styles.customSelectOption} ${isSelected ? styles.customSelectOptionActive : ""}`}
                onClick={() => {
                  onSelect(option.value);
                  onClose();
                }}
              >
                <span>{option.label}</span>
                {isSelected ? (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export default function CreateInvoiceDashboard() {
  const router = useRouter();
  const confirm = useConfirmation();
  const showToast = useToast();
  const searchParams = useSearchParams();
  const requestedTemplateKey = searchParams.get("template");
  const requestedTemplateSchema = isInvoiceTemplateId(requestedTemplateKey)
    ? getTemplateSchema(requestedTemplateKey)
    : null;

  // Workspace & User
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
  const workspaceInfo = useMemo(
    () => formatWorkspaceDisplay(workspaceName, formatOwnerName(userName)),
    [workspaceName, userName],
  );

  const todayIso = useMemo(() => new Date().toISOString().split("T")[0], []);
  const initialDueIso = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split("T")[0];
  }, []);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    setError,
    watch,
    trigger,
    formState: { errors, isDirty, isSubmitted, isValid, touchedFields, dirtyFields },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    mode: "onBlur",
    defaultValues: {
      clientId: "",
      invoiceNumber: "",
      issueDate: todayIso,
      dueDate: initialDueIso,
    },
  });

  function shouldShowFormError(field: keyof InvoiceFormValues): boolean {
    return Boolean(errors[field] && (isSubmitted || touchedFields[field] || dirtyFields[field]));
  }

  const [clientOptions, setClientOptions] = useState<ClientOption[]>([]);
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [invoiceSource, setInvoiceSource] = useState<InvoiceSource | null>(null);
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceDetail["status"]>("DRAFT");
  const [isHydrating, setIsHydrating] = useState(true);
  const [invoiceLoadFailed, setInvoiceLoadFailed] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [clientEmail, setClientEmail] = useState<string>("");
  const [invoiceNumber, setInvoiceNumber] = useState<string>("");
  const [invoiceNumberEdited, setInvoiceNumberEdited] = useState(false);
  const [issueDateEdited, setIssueDateEdited] = useState(false);
  const [dueDateEdited, setDueDateEdited] = useState(false);
  const [issueDate, setIssueDate] = useState<string>(todayIso);
  const [dueDate, setDueDate] = useState<string>(initialDueIso);
  const colorInputRef = useRef<HTMLInputElement>(null);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [discountType, setDiscountType] = useState<"PERCENTAGE" | "FIXED">("PERCENTAGE");
  const [discountOptionEdited, setDiscountOptionEdited] = useState(false);
  const [taxPercent, setTaxPercent] = useState<number>(0);
  const [taxOptionEdited, setTaxOptionEdited] = useState(false);
  const [taxLabel, setTaxLabel] = useState<string>("");
  const [shippingAmount, setShippingAmount] = useState<number>(0);
  const [depositPaid, setDepositPaid] = useState<number>(0);
  const [bankDetails, setBankDetails] = useState<Record<string, string> | undefined>();
  const bankName = bankDetails?.bankName ?? "";
  const bankAccountNumber = bankDetails?.bankAccountNumber ?? "";
  const [currency, setCurrency] = useState("USD");
  const [paymentTerms, setPaymentTerms] = useState<string>("Net 14 days");
  const [paymentMethod, setPaymentMethod] = useState<string>("Bank transfer");
  const [paymentTermsEdited, setPaymentTermsEdited] = useState(false);
  const [paymentMethodEdited, setPaymentMethodEdited] = useState(false);
  const [noteToClient, setNoteToClient] = useState<string>("");
  const noteTextareaRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const textarea = noteTextareaRef.current;
    if (!textarea) return;
    textarea.style.height = "36px";
    const contentHeight = textarea.scrollHeight;
    textarea.style.height = `${Math.min(Math.max(contentHeight, 36), 46)}px`;
    textarea.style.overflowY = contentHeight > 46 ? "auto" : "hidden";
  }, [noteToClient]);
  const [openCustomSelect, setOpenCustomSelect] = useState<
    "client" | "currency" | "discount" | "tax" | "paymentTerms" | "paymentMethod" | "typography" | null
  >(null);
  const [activeStep, setActiveStep] = useState<"details" | "review">("details");
  const [sendChannel, setSendChannel] = useState<"email" | "whatsapp" | "sms" | "link">("email");
  const [isSendingInvoice, setIsSendingInvoice] = useState(false);

  function applyPaymentTerm(label: string) {
    setPaymentTerms(label);
    const term = PAYMENT_TERMS.find((option) => option.label === label);
    if (!term) return;
    const newDueDate = addDaysIso(issueDate, term.days);
    setDueDate(newDueDate);
    setDueDateEdited(true);
    setValue("dueDate", newDueDate, { shouldDirty: true, shouldTouch: true });
  }

  // New Client Modal State
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const [newClientEmail, setNewClientEmail] = useState("");
  const [newClientAddress, setNewClientAddress] = useState("");
  const [newClientPhone, setNewClientPhone] = useState("");
  const [newClientCountry, setNewClientCountry] = useState("");
  const [newClientPhoneCountry, setNewClientPhoneCountry] = useState("");
  const [isPhoneCodeDropdownOpen, setIsPhoneCodeDropdownOpen] = useState(false);
  const [phoneCodeSearch, setPhoneCodeSearch] = useState("");
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false);
  const countryContainerRef = useRef<HTMLDivElement>(null);
  const phoneCodeContainerRef = useRef<HTMLDivElement>(null);
  const [clientErrors, setClientErrors] = useState<{ name?: string; email?: string; phone?: string; address?: string }>({});
  const [clientCreationError, setClientCreationError] = useState("");
  const [isCreatingClient, setIsCreatingClient] = useState(false);
  const clientFormHasChanges = Boolean(
    newClientName.trim() || newClientEmail.trim() || newClientAddress.trim() || newClientPhone.trim() || newClientCountry.trim(),
  );

  async function closeNewClientModal(force = false) {
    let discardedDraft = false;
    if (!force && clientFormHasChanges) {
      if (!await confirm({
        title: "Discard new client?",
        message: "The client details you entered will be lost.",
        confirmLabel: "Discard details",
        tone: "danger",
      })) return;
      discardedDraft = true;
    }
    setIsNewClientOpen(false);
    setNewClientName("");
    setNewClientEmail("");
    setNewClientAddress("");
    setNewClientPhone("");
    setNewClientCountry("");
    setNewClientPhoneCountry("");
    setIsPhoneCodeDropdownOpen(false);
    setPhoneCodeSearch("");
    setIsCountryDropdownOpen(false);
    setClientErrors({});
    setClientCreationError("");
    if (discardedDraft) showToast("New client details discarded.", { type: "info" });
  }

  const filteredCountries = useMemo(() => {
    const q = newClientCountry.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (country) =>
        country.name.toLowerCase().includes(q) ||
        country.iso2.toLowerCase().includes(q) ||
        country.dialCode.includes(q),
    );
  }, [newClientCountry]);

  const filteredPhoneCodeCountries = useMemo(() => {
    const query = phoneCodeSearch.trim().toLowerCase().replace(/^\+/, "");
    if (!query) return COUNTRIES;
    return COUNTRIES.filter((country) =>
      country.name.toLowerCase().includes(query) ||
      country.iso2.toLowerCase().includes(query) ||
      country.dialCode.replace(/^\+/, "").includes(query),
    );
  }, [phoneCodeSearch]);

  // Item validation gating
  const [showSubdesc, setShowSubdesc] = useState<Record<string, boolean>>({});
  const [itemsSubmitted, setItemsSubmitted] = useState(false);
  const [touchedItems, setTouchedItems] = useState<Record<string, boolean>>({});

  // Use one default invoice design; users can still adjust its colors and type.
  const [accentColor, setAccentColor] = useState<string>(
    () => requestedTemplateSchema?.defaultAccentColor ?? getTemplateSchema("classic").defaultAccentColor,
  );
  const [fontPreset, setFontPreset] = useState<string>(
    () => requestedTemplateSchema?.defaultFontPreset ?? getTemplateSchema("classic").defaultFontPreset,
  );
  const [templateKey, setTemplateKey] = useState<string>(
    () => requestedTemplateSchema?.id ?? "classic",
  );
  const [brandTagline, setBrandTagline] = useState(
    () => (!requestedTemplateSchema || requestedTemplateSchema.id === "classic") ? "Design with purpose." : "",
  );
  const activeTemplateSchema = useMemo(
    () => getTemplateSchema(templateKey),
    [templateKey],
  );
  const hasField = (name: string) => hasTemplateField(activeTemplateSchema, name);
  const fieldLabel = (name: string, fallback: string) =>
    getTemplateField(activeTemplateSchema, name)?.label ?? fallback;

  useEffect(() => {
    if (searchParams.get("id") || !requestedTemplateSchema) return;
    setTemplateKey(requestedTemplateSchema.id);
    setFontPreset(requestedTemplateSchema.defaultFontPreset);
    setAccentColor(requestedTemplateSchema.defaultAccentColor);
    if (requestedTemplateSchema.id === "classic") {
      setBrandTagline((current) => current || "Design with purpose.");
    }
  }, [requestedTemplateKey, requestedTemplateSchema]);

  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [savedDraftId, setSavedDraftId] = useState<string | null>(null);
  const [savedDigest, setSavedDigest] = useState<string>("");
  const [formError, setFormError] = useState<string>("");
  const [templateFieldErrors, setTemplateFieldErrors] = useState<Record<string, string>>({});
  const showTemplateFieldError = (name: string, alias?: string) => {
    const nestedName = Object.keys(templateFieldErrors).find((key) => key.startsWith(`${name}.`));
    const message = templateFieldErrors[name] ?? (alias ? templateFieldErrors[alias] : undefined) ??
      (nestedName ? templateFieldErrors[nestedName] : undefined);
    return message ? <span className={styles.fieldError} role="alert">{message}</span> : null;
  };
  const clearTemplateFieldError = (...names: string[]) => {
    setTemplateFieldErrors((current) => {
      const next = { ...current };
      names.forEach((name) => {
        delete next[name];
        Object.keys(next).filter((key) => key.startsWith(`${name}.`)).forEach((key) => delete next[key]);
      });
      return next;
    });
  };
  const [autoDownloadPdf, setAutoDownloadPdf] = useState<boolean>(false);
  const { isCollapsed: sidebarCollapsed, toggleCollapsed: toggleSidebarCollapsed } = useWorkspaceSidebarState();
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

  // Load clients and query params on mount
  useEffect(() => {
    let active = true;
    async function loadData() {
      const requestedId = searchParams.get("id");
      let invoiceLoaded = !requestedId;
      const token = (await restoreAuthSession().catch(() => null))?.accessToken;
      const [profile, settings, clients, nextNumber] = await Promise.allSettled([
        token ? fetchUserProfile() : Promise.resolve(null),
        token ? getSettings() : Promise.resolve(null),
        token ? listClients() : Promise.resolve([]),
        getNextInvoiceNumber(),
      ]);
      if (!active) return;

      if (profile.status === "fulfilled" && profile.value) {
        setUserName(profile.value.name ?? "");
        setUserPhotoURL(profile.value.photoURL);
        setWorkspaceName(profile.value.organizationName ?? "");
        setUserRole(profile.value.organizationRole ?? "");
      }
      const workspaceSettings = settings.status === "fulfilled" ? settings.value : null;
      if (workspaceSettings) {
        if (workspaceSettings.businessName) setWorkspaceName(workspaceSettings.businessName);
        if (!requestedId && workspaceSettings.defaultCurrency) {
          const defaultCurrency = workspaceSettings.defaultCurrency.trim().toUpperCase();
          if (SUPPORTED_CURRENCIES.includes(defaultCurrency as (typeof SUPPORTED_CURRENCIES)[number])) {
            setCurrency(defaultCurrency);
          }
        }
        setBrandTagline(
          workspaceSettings.brandTagline ??
            (!requestedTemplateSchema || requestedTemplateSchema.id === "classic" ? "Design with purpose." : ""),
        );
        if (workspaceSettings.defaultTaxRate !== null && workspaceSettings.defaultTaxRate !== undefined) {
          const rate = Number(workspaceSettings.defaultTaxRate);
          setTaxPercent(rate <= 1 && rate > 0 ? rate * 100 : rate);
          setTaxOptionEdited(true);
        }
        if (workspaceSettings.defaultNotes) setNoteToClient(workspaceSettings.defaultNotes);
      }
      if (clients.status === "fulfilled") {
        setClientOptions(clients.value.map((client) => ({
          id: client.id,
          name: client.name,
          email: client.email ?? "",
          address: client.address ?? "",
          phone: client.phone ?? "",
          company: client.company ?? "",
          initials: client.name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase(),
        })));
        const requestedClientId = searchParams.get("clientId");
        const preselected = requestedClientId
          ? clients.value.find((client) => client.id === requestedClientId)
          : undefined;
        if (preselected) {
          setSelectedClientId(preselected.id);
          setClientEmail(preselected.email ?? "");
          setValue("clientId", preselected.id);
        }
      }

      if (!requestedId) {
        if (nextNumber.status === "fulfilled" && nextNumber.value) {
          setInvoiceNumber(nextNumber.value);
          setValue("invoiceNumber", nextNumber.value);
        } else if (workspaceSettings?.invoicePrefix) {
          const prefix = workspaceSettings.invoicePrefix.replace(/[^a-zA-Z0-9-]/g, "").replace(/-+$/, "") || "INV";
          const number = `${prefix}-${new Date().getUTCFullYear()}-000001`;
          setInvoiceNumber(number);
          setValue("invoiceNumber", number);
        }
      } else {
        let detail = readLocalInvoice(requestedId);
        let source: InvoiceSource = "local";
        let loadError = "This invoice could not be found in your workspace or saved local invoices.";
        if (token && isUuid(requestedId)) {
          try {
            detail = await getInvoice(requestedId);
            source = "backend";
          } catch (error) {
            loadError = error instanceof Error ? error.message : loadError;
          }
        }
        if (!active) return;
        if (!detail) {
          setInvoiceLoadFailed(true);
          setFormError(loadError);
          if (!token && isUuid(requestedId)) router.replace("/login");
        } else {
          invoiceLoaded = true;
          setCurrency(detail.currency?.trim().toUpperCase() || "USD");
          setInvoiceId(detail.id);
          setInvoiceSource(source);
          setInvoiceStatus(detail.status ?? "DRAFT");
          const detailExtras = detail as InvoiceDetail & {
            taxName?: string | null;
            taxLabel?: string | null;
            clientCountry?: string | null;
            paymentMethod?: string | null;
          };
          if (detail.senderName) setWorkspaceName(detail.senderName);
          const client = {
            id: detail.clientId ?? `local-client-${detail.id}`,
            name: detail.clientName,
            email: detail.clientEmail ?? "",
            address: detail.clientAddress ?? "",
            phone: detail.clientPhone ?? "",
            company: detail.clientCompany ?? "",
            country: detailExtras.clientCountry ?? undefined,
            initials: detail.clientName.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase(),
          };
          setClientOptions((current) => current.some((option) => option.id === client.id) ? current : [client, ...current]);
          setSelectedClientId(client.id);
          setClientEmail(detail.clientEmail ?? "");
          const issue = dateInputValue(detail.issuedAt, todayIso);
          const due = dateInputValue(detail.dueAt, initialDueIso);
          setInvoiceNumber(detail.invoiceNumber);
          setInvoiceNumberEdited(true);
          setIssueDate(issue);
          setIssueDateEdited(true);
          setDueDate(due);
          setDueDateEdited(true);
          setDiscountType(detail.globalDiscountType === "FIXED" ? "FIXED" : "PERCENTAGE");
          setDiscountOptionEdited(true);
          setDiscountPercent(Number(detail.globalDiscountValue ?? 0));
          setTaxPercent(Number(detail.taxRate ?? 0) * 100);
          setTaxOptionEdited(true);
          setTaxLabel(detailExtras.taxName ?? detailExtras.taxLabel ?? "");
          setShippingAmount(Number(detail.shippingAmount ?? 0));
          setDepositPaid(Number(detail.depositPaid ?? 0));
          setBankDetails(detail.bankDetails ?? undefined);
          const paymentParts = (detail.paymentTerms ?? "").split(" · ");
          setPaymentTerms(paymentParts[0] || "Net 14 days");
          setPaymentTermsEdited(true);
          setPaymentMethod(detailExtras.paymentMethod ?? paymentParts[1] ?? "Bank transfer");
          setPaymentMethodEdited(true);
          setNoteToClient(detail.notes ?? "");
          setBrandTagline(detail.brandTagline ?? "");
          setFontPreset(detail.fontKey || presetForTemplate(detail.templateKey) || "studio");
          setTemplateKey(detail.templateKey || "classic");
          setAccentColor(detail.accentColor || getInvoiceFontPreset(detail.fontKey || "studio").accent);
          setItems(detail.items.length > 0 ? detail.items.map((item, index) => ({
            id: item.id ?? `item-${index + 1}`,
            description: item.description,
            quantity: Number(item.quantity),
            rate: Number(item.unitPrice),
            discountType: item.discountType,
            discountValue: Number(item.discountValue ?? 0),
            taxRate: item.taxRate === undefined ? undefined : Number(item.taxRate),
          })) : [{ id: "item-1", description: "", quantity: 1, rate: 0 }]);
          reset({ clientId: client.id, invoiceNumber: detail.invoiceNumber, issueDate: issue, dueDate: due });
          setItemsSubmitted(false);
          setTouchedItems({});
        }
      }

      if (invoiceLoaded && (searchParams.get("preview") === "1" || searchParams.get("download") === "1" || searchParams.get("whatsapp") === "1")) {
        setActiveStep("review");
      }
      if (invoiceLoaded && (searchParams.get("download") === "1" || searchParams.get("whatsapp") === "1")) setAutoDownloadPdf(true);
      if (invoiceLoaded && searchParams.get("whatsapp") === "1") {
        const pdfMessage = encodeURIComponent("Hello, please find attached invoice in PDF format. Thank you!");
        window.setTimeout(() => window.open(`https://wa.me/?text=${pdfMessage}`, "_blank"), 1200);
      }
      setIsHydrating(false);
    }
    loadData();
    return () => {
      active = false;
    };
  }, [initialDueIso, reset, router, searchParams, setValue, todayIso]);

  // Close country dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (countryContainerRef.current && !countryContainerRef.current.contains(event.target as Node)) {
        setIsCountryDropdownOpen(false);
      }
      if (phoneCodeContainerRef.current && !phoneCodeContainerRef.current.contains(event.target as Node)) {
        setIsPhoneCodeDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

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
    const errors: { name?: string; email?: string; phone?: string; address?: string } = {};
    setClientCreationError("");

    const trimmedName = newClientName.trim();
    const trimmedEmail = newClientEmail.trim().toLowerCase();
    const trimmedCountry = newClientCountry.trim();
    const selectedCountry = COUNTRIES.find((country) => country.iso2 === newClientPhoneCountry);
    const phoneDigits = newClientPhone.replace(/\D/g, "");
    const normalizedPhone = phoneDigits
      ? `${selectedCountry?.dialCode ?? ""}${phoneDigits}`
      : "";

    if (!trimmedName) errors.name = "Client / Company Name is required.";
    else if (clientOptions.some((client) => client.name.trim().toLowerCase() === trimmedName.toLowerCase())) {
      errors.name = "A client with this name already exists.";
    }

    if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) errors.email = "Please enter a valid email address";
    else if (trimmedEmail && clientOptions.some((client) => client.email.trim().toLowerCase() === trimmedEmail)) {
      errors.email = "A client with this email already exists.";
    }

    if (newClientAddress.trim().length > 255) {
      errors.address = "Address must be 255 characters or fewer.";
    }

    if (phoneDigits) {
      if (!selectedCountry) {
        errors.phone = "Choose a country to add its calling code.";
      } else if (!/^\+[1-9]\d{6,14}$/.test(normalizedPhone)) {
        errors.phone = `Enter a valid phone number for ${selectedCountry.dialCode}.`;
      }
    }

    if (Object.keys(errors).length > 0) {
      setClientErrors(errors);
      return;
    }

    setClientErrors({});
    setIsCreatingClient(true);
    try {
      const initials = trimmedName
        .split(" ")
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase() || "";

      let createdId = makeLocalId();
      const formattedAddress = [newClientAddress.trim().slice(0, MAX_ADDRESS_LENGTH), trimmedCountry].filter(Boolean).join(", ");
      const token = await getValidAccessToken();
      if (token) {
        try {
          const created = await createClient({
            name: trimmedName,
            email: trimmedEmail || undefined,
            phone: normalizedPhone || undefined,
            address: formattedAddress,
          });
          createdId = created.id;
        } catch (err) {
          const message = err instanceof Error
            ? err.message
            : "Could not create client on the server.";
          setClientCreationError(message);
          showToast(message, { type: "error" });
          return;
        }
      }

      const newClient: ClientOption = {
        id: createdId,
        name: trimmedName,
        email: trimmedEmail,
        address: formattedAddress,
        phone: normalizedPhone,
        country: trimmedCountry || undefined,
        initials,
      };

      setClientOptions((prev) => [newClient, ...prev]);
      setSelectedClientId(newClient.id);
      setClientEmail(newClient.email);
      setValue("clientId", newClient.id, { shouldDirty: true, shouldTouch: true });
      closeNewClientModal(true);
      showToast("Client created successfully.", { type: "success" });
    } finally {
      setIsCreatingClient(false);
    }
  }

  function toggleSubdesc(id: string) {
    setShowSubdesc((current) => ({ ...current, [id]: !current[id] }));
  }

  const selectedClient = useMemo(
    () => clientOptions.find((c) => c.id === selectedClientId) ?? EMPTY_CLIENT,
    [clientOptions, selectedClientId]
  );

  const invoiceThemeSelection = useMemo(
    () => ({ template: templateKey, fontPreset, accentColor }),
    [templateKey, fontPreset, accentColor],
  );
  const classicThemeStyle = useMemo(
    () => invoiceThemeStyle(resolveInvoiceTheme(invoiceThemeSelection)),
    [invoiceThemeSelection],
  );
  const selectedCurrencySymbol = currencySymbol(currency);
  const displayMoney = (value: number) => formatDisplayMoney(value, currency);
  const clientAddressWithCountry = [selectedClient.address, selectedClient.country].filter(Boolean).join(", ");
  const previewExtras = useMemo(
    () => ({
      taxLabel: taxLabel.trim() || undefined,
      workspaceInitials: workspaceInfo.initials,
    }),
    [taxLabel, workspaceInfo.initials],
  );

  const itemValidation = useMemo(() => items.map((item) => validateItem(item)), [items]);
  const hasItemValidationErrors = itemValidation.some((error) => Object.keys(error).length > 0);

  const currentDigest = useMemo(
    () => JSON.stringify({
      formDirty: isDirty,
      clientId: selectedClientId,
      clientName: selectedClient.name,
      clientCompany: selectedClient.company,
      invoiceNumber,
      currency,
      issueDate,
      dueDate,
      items: items.map((item) => ({
        id: item.id,
        description: item.description.trim(),
        subDescription: item.subDescription?.trim() ?? "",
        quantity: item.quantity,
        rate: item.rate,
        discountType: item.discountType ?? "NONE",
        discountValue: item.discountValue ?? 0,
        taxRate: item.taxRate ?? null,
      })),
      discountType,
      discountPercent,
      taxPercent,
      taxLabel,
      shippingAmount,
      depositPaid,
      paymentTerms,
      paymentMethod,
      noteToClient: normalizeNotes(noteToClient),
      templateKey,
      fontPreset,
      accentColor,
      brandTagline,
    }),
    [
      isDirty,
      selectedClientId,
      invoiceNumber,
      issueDate,
      dueDate,
      items,
      discountType,
      discountPercent,
      taxPercent,
      taxLabel,
      shippingAmount,
      depositPaid,
      currency,
      paymentTerms,
      paymentMethod,
      noteToClient,
      templateKey,
      fontPreset,
      accentColor,
      brandTagline,
    ],
  );

  useEffect(() => {
    if (!isHydrating && !savedDigest) setSavedDigest(currentDigest);
  }, [isHydrating, currentDigest, savedDigest]);

  const hasUnsavedChanges = !isHydrating && Boolean(savedDigest) && currentDigest !== savedDigest;

  useEffect(() => {
    if (hasUnsavedChanges) setIsSaved(false);
  }, [hasUnsavedChanges]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleDocumentClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;
      event.preventDefault();
      event.stopPropagation();
      void confirmDiscard().then((confirmed) => {
        if (confirmed) {
          showToast("Invoice changes discarded.", { type: "info" });
          router.push(`${url.pathname}${url.search}${url.hash}`);
        }
      });
    };
    document.addEventListener("click", handleDocumentClick, true);
    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
    };
  }, [hasUnsavedChanges, router, showToast]);

  function confirmDiscard(): Promise<boolean> {
    return !hasUnsavedChanges
      ? Promise.resolve(true)
      : confirm({
          titleLead: "Discard this ",
          titleAccent: "invoice?",
          message: "",
          messageLead: "Your edits to ",
          messageAccent: invoiceNumber.trim() || "this invoice",
          messageTail: " haven't been saved and will be lost. This can't be undone.",
          confirmLabel: "Discard",
          cancelLabel: "Keep editing",
          tone: "danger",
        });
  }

  const validItems = useMemo(
    () => items.filter((item) => item.description.trim() !== "" || item.rate > 0),
    [items],
  );

  const previewInvoice = useMemo<Invoice>(
    () => ({
      id: "draft",
      invoiceNumber: invoiceNumber.trim() || "Draft",
      currency: currency,
      issuedAt: issueDate,
      dueAt: dueDate,
      sender: { name: workspaceName, tagline: brandTagline || undefined },
      client: {
        name: selectedClient.name,
        company: selectedClient.company,
        email: clientEmail.trim(),
        phone: selectedClient.phone,
        address: clientAddressWithCountry || undefined,
      },
      items: validItems.map((item) => ({
        id: item.id,
        description: item.description.trim(),
        quantity: item.quantity,
        unitPrice: item.rate,
        discountType: item.discountType,
        discountValue: item.discountValue,
        taxRate: item.taxRate,
      })),
      discountType: discountPercent > 0 ? discountType : "NONE",
      discountValue: discountPercent,
      taxRate: taxPercent / 100,
      shippingAmount,
      paidAmount: depositPaid,
      notes: normalizeNotes(noteToClient),
      paymentTerms,
      paymentMethod,
      theme: invoiceThemeSelection,
    }),
    [
      workspaceName,
      invoiceThemeSelection,
      invoiceNumber,
      currency,
      issueDate,
      dueDate,
      selectedClient,
      clientEmail,
      clientAddressWithCountry,
      validItems,
      discountPercent,
      discountType,
      taxPercent,
      shippingAmount,
      depositPaid,
      noteToClient,
      paymentTerms,
      paymentMethod,
    ],
  );
  const previewCalculation = useMemo(
    () => calculateInvoice(previewInvoice),
    [previewInvoice],
  );

  const subtotal = previewCalculation.subtotal;
  const discountAmount = previewCalculation.discountAmount;
  const taxAmount = previewCalculation.taxAmount;
  const totalDue = previewCalculation.totalAmount;


  function handleAddItem() {
    clearTemplateFieldError("items");
    setItems((prev) => [
      ...prev,
      {
        id: "item-" + Date.now(),
        description: "",
        quantity: 0,
        rate: 0,
      },
    ]);
  }

  function handleRemoveItem(id: string) {
    clearTemplateFieldError("items");
    if (items.length <= 1) {
      showToast("At least one invoice item is required.", {
        type: "warning",
        duration: 2000,
      });
      return;
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  function handleUpdateItem(id: string, field: keyof ItemRow, value: string | number) {
    clearTemplateFieldError("items");
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        if (field === "description") return { ...item, description: String(value).slice(0, MAX_ITEM_NAME_LENGTH) };
        if (field === "subDescription") return { ...item, subDescription: String(value).slice(0, MAX_SUBDESCRIPTION_LENGTH) };
        if (field === "quantity") return { ...item, quantity: Number(value) || 0 };
        if (field === "rate") return { ...item, rate: Math.max(0, Number(value) || 0) };
        if (field === "discountValue") return { ...item, discountValue: Math.max(0, Number(value) || 0) };
        return { ...item, [field]: value };
      })
    );
  }

  function handleItemBlur(id: string) {
    setTouchedItems((current) => ({ ...current, [id]: true }));
    setItems((prev) => prev.map((item) => (
      item.id === id
        ? {
            ...item,
            rate: Number(formatMoneyField(item.rate)),
            discountValue: Number(formatMoneyField(item.discountValue ?? 0)),
          }
        : item
    )));
  }

  async function handleSaveDraft(values: InvoiceFormValues) {
    const isUpdatingDraft = Boolean(invoiceId);
    setFormError("");
    setTemplateFieldErrors({});
    setItemsSubmitted(true);
    let savedInvoiceId = invoiceId;
    let token: string | null = null;
    if (invoiceSource === "backend") {
      try {
        token = await getValidAccessToken();
      } catch (error) {
        setFormError(error instanceof Error ? error.message : "Could not restore your session.");
        return;
      }
    }
    if (hasItemValidationErrors) {
      const firstError = itemValidation.find((error) => Object.keys(error).length > 0);
      setFormError(firstError?.description ?? firstError?.quantity ?? firstError?.rate ?? "Check the invoice items.");
      return;
    }
    if (invoiceSource === "backend" && !token) {
      router.replace("/login");
      return;
    }
    if (!isValidIsoDate(values.issueDate)) {
      setError("issueDate", { type: "validate", message: "Enter a valid issue date." });
      return;
    }
    if (!isValidIsoDate(values.dueDate)) {
      setError("dueDate", { type: "validate", message: "Enter a valid due date." });
      return;
    }
    if (compareIsoDates(values.dueDate, values.issueDate) < 0) {
      setError("dueDate", { type: "validate", message: "Due date must be on or after the issue date." });
      return;
    }
    if (invoiceId && invoiceStatus !== "DRAFT") {
      setFormError("Only draft invoices can be edited.");
      return;
    }
    const finalItems = items.filter((item) => item.description.trim() || item.rate > 0);
    if (finalItems.length === 0 || finalItems.some((item) => !item.description.trim())) {
      setFormError("Add a description to every invoice item before saving.");
      return;
    }
    if (!previewCalculation.isValid) {
      setFormError(previewCalculation.issues[0]?.message ?? "Check the invoice item amounts.");
      return;
    }
    const trimmedClientEmail = clientEmail.trim();
    if (trimmedClientEmail && !EMAIL_REGEX.test(trimmedClientEmail)) {
      setFormError("Please enter a valid client email address.");
      return;
    }

    const invoiceNumberValue = values.invoiceNumber.trim();
    const schemaErrors = validateTemplateFieldValues(activeTemplateSchema, {
      clientId: selectedClientId,
      invoiceNumber: invoiceNumberValue,
      issueDate: values.issueDate,
      dueDate: values.dueDate,
      currency,
      fontKey: fontPreset,
      accentColor,
      items: finalItems,
      clientCompany: selectedClient.company,
      clientEmail: trimmedClientEmail,
      clientPhone: selectedClient.phone,
      clientAddress: clientAddressWithCountry,
      brandTagline,
      globalDiscountType: discountPercent > 0 ? discountType : "NONE",
      globalDiscountValue: discountPercent,
      taxRate: taxPercent / 100,
      shippingAmount,
      depositPaid,
      bankDetails: { bankName, bankAccountNumber },
      paymentTerms,
      paymentMethod,
      notes: normalizeNotes(noteToClient),
    });
    if (Object.keys(schemaErrors).length > 0) {
      setTemplateFieldErrors(schemaErrors);
      const [firstField, firstMessage] = Object.entries(schemaErrors)[0];
      setFormError(firstMessage);
      const formFieldMap: Record<string, keyof InvoiceFormValues> = {
        clientId: "clientId",
        invoiceNumber: "invoiceNumber",
        issueDate: "issueDate",
        dueDate: "dueDate",
      };
      if (formFieldMap[firstField]) {
        setError(formFieldMap[firstField], { type: "template-schema", message: firstMessage });
      }
      return;
    }
    if (!token || invoiceSource === "local") {
      try {
        const raw = localStorage.getItem("invoicestudio_local_invoices");
        const saved: unknown = raw ? JSON.parse(raw) : [];
        const records = Array.isArray(saved) ? saved as Array<Record<string, unknown>> : [];
        const duplicate = records.some((record) =>
          record.invoiceNumber === invoiceNumberValue && record.id !== invoiceId,
        );
        if (duplicate) {
          setError("invoiceNumber", { type: "duplicate", message: "This invoice number is already used." });
          return;
        }
        if (invoiceSource === "backend" && !token) {
          router.replace("/login");
          return;
        }
        setIsSaving(true);
        const id = invoiceId ?? makeLocalId();
        const issueDateTime = new Date(`${values.issueDate}T00:00:00.000Z`).toISOString();
        const dueDateTime = new Date(`${values.dueDate}T00:00:00.000Z`).toISOString();
        const total = previewCalculation.totalAmount;
        const localInvoice: InvoiceSummary & Record<string, unknown> = {
          id,
          invoiceNumber: invoiceNumberValue,
          status: "DRAFT",
          currency,
          clientId: selectedClientId,
          clientName: selectedClient.name,
          clientCompany: selectedClient.company || null,
          clientEmail: trimmedClientEmail || null,
          clientPhone: selectedClient.phone || null,
          clientAddress: clientAddressWithCountry || null,
          totalAmount: total,
          balanceDue: previewCalculation.remainingBalance,
          issuedAt: issueDateTime,
          dueAt: dueDateTime,
          paidAt: null,
          templateKey,
          fontKey: fontPreset,
          accentColor,
          brandTagline: brandTagline || null,
          globalDiscountType: discountPercent > 0 ? discountType : "NONE",
          globalDiscountValue: discountPercent,
          taxRate: taxPercent / 100,
          shippingAmount,
          depositPaid,
          bankDetails,
          notes: normalizeNotes(noteToClient),
          paymentTerms: [paymentTerms, paymentMethod].filter(Boolean).join(" · "),
          paymentMethod,
          taxName: taxLabel.trim() || undefined,
          items: finalItems.map((item) => ({
            description: item.description.trim(),
            quantity: item.quantity,
            unitPrice: item.rate,
            discountType: item.discountType,
            discountValue: item.discountValue,
            taxRate: item.taxRate,
          })),
        };
        localStorage.setItem(
          "invoicestudio_local_invoices",
          JSON.stringify([localInvoice, ...records.filter((record) => record.id !== id)]),
        );
        setInvoiceId(id);
        setInvoiceSource("local");
        setInvoiceStatus("DRAFT");
        window.dispatchEvent(new Event("invoice-data-changed"));
      } catch (error) {
        const message = error instanceof Error ? error.message : "Could not save invoice locally.";
        setFormError(message);
        showToast(message, { type: "error" });
        setIsSaving(false);
        return;
      }
    } else {
      if (!isUuid(selectedClientId)) {
        setFormError("Choose a client saved in your workspace before saving this invoice.");
        return;
      }
      setIsSaving(true);
      const payload = {
        clientId: selectedClientId,
        clientName: selectedClient.name,
        clientCompany: selectedClient.company || undefined,
        clientEmail: trimmedClientEmail || undefined,
        clientPhone: selectedClient.phone || undefined,
        clientAddress: clientAddressWithCountry || undefined,
        invoiceNumber: invoiceNumberValue,
        currency,
        issueDate: new Date(`${values.issueDate}T00:00:00.000Z`).toISOString(),
        dueDate: new Date(`${values.dueDate}T00:00:00.000Z`).toISOString(),
        globalDiscountType: discountPercent > 0 ? discountType : "NONE" as const,
        globalDiscountValue: discountPercent,
        taxRate: taxPercent / 100,
        shippingAmount,
        depositPaid,
        bankDetails,
        paymentTerms: paymentTerms || undefined,
        paymentMethod: paymentMethod || undefined,
        notes: normalizeNotes(noteToClient) || undefined,
        templateKey,
        fontKey: fontPreset,
        accentColor,
        brandTagline: brandTagline || undefined,
        items: finalItems.map((item) => ({
          description: item.description.trim(),
          quantity: item.quantity,
          unitPrice: item.rate,
          discountType: item.discountType,
          discountValue: item.discountValue,
          taxRate: item.taxRate,
        })),
      };
      try {
        const saved = invoiceId && invoiceSource === "backend"
          ? await updateInvoice(invoiceId, payload)
          : await createInvoice(payload);
        setInvoiceId(saved.id);
        setInvoiceSource("backend");
        setInvoiceStatus(saved.status);
      } catch (error) {
        if (error instanceof InvoiceApiError) {
          setTemplateFieldErrors(error.fieldErrors);
          const formFieldMap: Record<string, keyof InvoiceFormValues> = {
            clientId: "clientId",
            invoiceNumber: "invoiceNumber",
            issueDate: "issueDate",
            dueDate: "dueDate",
          };
          for (const [fieldName, message] of Object.entries(error.fieldErrors)) {
            const formField = formFieldMap[fieldName];
            if (formField) setError(formField, { type: "server", message });
          }
        }
        if (error instanceof InvoiceApiError && error.status === 409) {
          setError("invoiceNumber", { type: "duplicate", message: error.message });
          setFormError("Please choose a different invoice number.");
          showToast("Please choose a different invoice number.", { type: "error" });
        } else {
          const message = error instanceof Error ? error.message : "Failed to save invoice.";
          setFormError(message);
          showToast(message, { type: "error" });
        }
        setIsSaving(false);
        return;
      }
    }

    setSavedDraftId(invoiceId);
    setSavedDigest(currentDigest);
    setIsSaved(true);
    setIsSaving(false);
    showToast(isUpdatingDraft ? "Invoice updated successfully." : "Invoice created successfully.", {
      type: "success",
    });
  }

  function formatDate(dStr: string) {
    if (!dStr) return "";
    const [y, m, d] = dStr.split("-").map(Number);
    if (!y || !m || !d) return dStr;
    return new Date(y, m - 1, d).toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  }

  const dueDateError =
    issueDate && dueDate && compareIsoDates(dueDate, issueDate) < 0
      ? "Due date must be on or after the issue date."
      : "";
  const isReadOnly = Boolean(invoiceId && invoiceStatus !== "DRAFT");

  async function handleReviewSendAction() {
    if (isSendingInvoice) return;
    const recipientEmail = (clientEmail.trim() || selectedClient.email || "").trim();
    const shareContent = createInvoiceShareContent(previewInvoice, previewCalculation);

    if (sendChannel === "email") {
      if (invoiceId && invoiceSource === "backend") {
        if (!recipientEmail) {
          showToast("Add a valid client email address before sending.", { type: "error" });
          return;
        }
        setIsSendingInvoice(true);
        try {
          const result = await forwardInvoice(invoiceId, { to: recipientEmail });
          setInvoiceStatus(result.invoice.status);
          showToast(`Invoice sent to ${result.sentTo}.`, { type: "success" });
        } catch (error) {
          showToast(
            error instanceof Error ? error.message : "Could not send invoice email.",
            { type: "error" },
          );
        } finally {
          setIsSendingInvoice(false);
        }
        return;
      }
      window.location.href = createEmailShareUrl(previewInvoice, previewCalculation);
      showToast("Email draft opened in your mail client.", { type: "info" });
      return;
    }

    if (sendChannel === "whatsapp") {
      let text = shareContent.message;
      if (invoiceId && invoiceSource === "backend") {
        setIsSendingInvoice(true);
        try {
          const { publicUrl } = await getPublicLink(invoiceId);
          text = `${shareContent.message}\n\nView invoice: ${publicUrl}`;
        } catch {
          // Fall back to summary text if public link lookup fails.
        } finally {
          setIsSendingInvoice(false);
        }
      }
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
      return;
    }

    if (sendChannel === "sms") {
      let text = `Invoice ${previewInvoice.invoiceNumber} — Total due: ${displayMoney(previewCalculation.remainingBalance)}`;
      if (invoiceId && invoiceSource === "backend") {
        setIsSendingInvoice(true);
        try {
          const { publicUrl } = await getPublicLink(invoiceId);
          text = `${text}\n${publicUrl}`;
        } catch {
          // Fall back to summary text.
        } finally {
          setIsSendingInvoice(false);
        }
      }
      const phone = (selectedClient.phone || "").replace(/[^\d+]/g, "");
      if (phone) {
        window.location.href = `sms:${phone}?body=${encodeURIComponent(text)}`;
      } else if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        showToast("SMS text copied to clipboard (add a client phone to open SMS directly).", {
          type: "info",
        });
      }
      return;
    }

    if (sendChannel === "link") {
      if (!invoiceId || invoiceSource !== "backend") {
        showToast("Save the invoice draft to your workspace first to generate a public link.", {
          type: "info",
        });
        return;
      }
      setIsSendingInvoice(true);
      try {
        const { publicUrl } = await getPublicLink(invoiceId);
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(publicUrl);
          showToast("Public invoice link copied to clipboard.", { type: "success" });
        } else {
          showToast(`Public link ready: ${publicUrl}`, { type: "info" });
        }
      } catch (error) {
        showToast(
          error instanceof Error ? error.message : "Could not generate public invoice link.",
          { type: "error" },
        );
      } finally {
        setIsSendingInvoice(false);
      }
    }
  }

  const livePreviewContent =
    templateKey === "classic" ? (
      <div className={styles.paperContainer} style={classicThemeStyle}>
        <div className={styles.paperHeader}>
          <div className={styles.paperBrand}>
            <h4>{workspaceInfo.name}</h4>
            <p>{brandTagline.trim() || "Design with purpose."}</p>
          </div>
          <div className={styles.paperInvoiceTitle}>INVOICE</div>
        </div>

        <div className={styles.paperDivider} />

        <div className={styles.paperMetaRow}>
          <div>
            <div className={styles.paperMetaLabel}>BILL TO</div>
            <div className={styles.paperMetaVal}>
              {selectedClient.name || "No client selected"}
            </div>
            <div className={styles.paperMetaSub}>
              {clientEmail.trim() || selectedClient.email || "—"}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className={styles.paperMetaLabel}>
              {invoiceNumber.trim() || "Draft"}
            </div>
            <div className={styles.paperMetaSub} suppressHydrationWarning>
              Issued {formatDate(issueDate)}
            </div>
            <div className={styles.paperMetaSub} suppressHydrationWarning>
              Due {formatDate(dueDate)}
            </div>
          </div>
        </div>

        <div className={styles.paperTable}>
          <div className={styles.paperTableHeader}>
            <span>DESCRIPTION</span>
            <span>AMOUNT</span>
          </div>
          {items.map((item) => (
            <div key={item.id} className={styles.paperTableRow}>
              <div className={styles.paperItemCell}>
                <span className={item.description.trim() ? styles.paperItemName : styles.paperItemEmpty}>
                  {item.description.trim() || "Item name required"}
                </span>
                {item.subDescription?.trim() ? (
                  <span className={styles.paperItemDesc}>{item.subDescription.trim()}</span>
                ) : null}
              </div>
              <strong>{displayMoney(Number(item.quantity || 0) * Number(item.rate || 0))}</strong>
            </div>
          ))}
        </div>

        {(previewCalculation.discountAmount > 0 ||
          previewCalculation.taxAmount > 0 ||
          shippingAmount > 0 ||
          depositPaid > 0) ? (
          <div className={styles.paperBreakdown}>
            <div className={styles.paperBreakdownRow}>
              <span>Subtotal</span>
              <span>{displayMoney(previewCalculation.subtotal)}</span>
            </div>
            {previewCalculation.discountAmount > 0 ? (
              <div className={styles.paperBreakdownRow}>
                <span>Discount</span>
                <span>−{displayMoney(previewCalculation.discountAmount)}</span>
              </div>
            ) : null}
            {previewCalculation.taxAmount > 0 ? (
              <div className={styles.paperBreakdownRow}>
                <span>{taxLabel.trim() || `Tax (${taxPercent}%)`}</span>
                <span>{displayMoney(previewCalculation.taxAmount)}</span>
              </div>
            ) : null}
            {shippingAmount > 0 ? (
              <div className={styles.paperBreakdownRow}>
                <span>Shipping</span>
                <span>{displayMoney(shippingAmount)}</span>
              </div>
            ) : null}
            {depositPaid > 0 ? (
              <div className={styles.paperBreakdownRow}>
                <span>Deposit paid</span>
                <span>−{displayMoney(depositPaid)}</span>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className={styles.paperTotalRow}>
          <span className={styles.paperTotalLabel}>Total due</span>
          <span className={styles.paperTotalValue}>
            {displayMoney(previewCalculation.remainingBalance)}
          </span>
        </div>

        {noteToClient.trim() ? (
          <div className={styles.paperFooterNote}>{noteToClient.trim()}</div>
        ) : null}
      </div>
    ) : (
      <InvoicePreview
        compact
        hideToolbar
        sectionClassName={styles.compactPreviewEmbed}
        viewportClassName={styles.compactPreviewViewport}
        invoice={previewInvoice}
        calculation={previewCalculation}
        fallbackTheme={invoiceThemeSelection}
        taxLabel={taxLabel}
        workspaceInitials={workspaceInfo.initials}
        bankDetails={bankDetails}
        showShareActions={false}
      />
    );

  useEffect(() => {
    document.title = invoiceId
      ? invoiceStatus === "DRAFT"
        ? "Edit Draft Invoice"
        : "View Invoice"
      : "Create Invoice";
  }, [invoiceId, invoiceStatus]);

  if (searchParams.get("id") && isHydrating) {
    return <CreateInvoiceSkeleton />;
  }

  if (invoiceLoadFailed) {
    return (
      <div className={styles.invoiceState} role="alert">
        <div className={styles.invoiceStateCard}>
          <span className={styles.invoiceStateErrorMark} aria-hidden="true">!</span>
          <h1 className={styles.invoiceStateTitle}>Invoice unavailable</h1>
          <p className={styles.invoiceStateText}>
            {formError || "This invoice could not be found in your workspace or saved local invoices."}
          </p>
          <div className={styles.invoiceStateActions}>
            <Link className={styles.invoiceStateButton} href="/dashboard">
              Back to dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`app-dashboard-shell dashboard-page ${styles.dashboard}${sidebarCollapsed ? " is-sidebar-collapsed" : ""}`}>
      {/* Sidebar Navigation */}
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
      />
      {/* Main Content Area */}
      <main className={styles.main}>
        {/* Topbar */}
        <header className="dash-topbar">
          <label className="dash-global-search">
            <img src="/figma/dashboard/table-search.svg" alt="" />
            <input
              type="search"
              placeholder="Search anything..."
              aria-label="Search anything"
            />
            <kbd className={styles.searchShortcut} aria-hidden="true">⌘K</kbd>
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
              name={userName}
              photoURL={userPhotoURL}
            />
          </div>
        </header>

        {/* Content Body */}
        <div className={styles.content}>
          {/* Title and Actions */}
          <div className={styles.pageHeader}>
            <div className={styles.titleArea}>
              <h1>{invoiceId ? invoiceStatus === "DRAFT" ? "Edit Draft Invoice" : "View Invoice" : "Create Invoice"}</h1>
              <p>Turn your work into a beautifully clear invoice.</p>
            </div>
            <div className={styles.headerActions}>
              {isReadOnly ? (
                <button
                  type="button"
                  className={styles.btnReviewInvoice}
                  onClick={() => setAutoDownloadPdf(true)}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  <span>Download</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className={styles.btnCancel}
                    onClick={async () => {
                      if (await confirmDiscard()) {
                        if (hasUnsavedChanges) showToast("Invoice changes discarded.", { type: "info" });
                        router.push("/dashboard");
                      }
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={styles.btnSaveDraft}
                    onClick={handleSubmit(handleSaveDraft)}
                    disabled={isSaving || isHydrating || invoiceLoadFailed || !isValid}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
                      <polyline points="17 21 17 13 7 13 7 21"/>
                      <polyline points="7 3 7 8 15 8"/>
                    </svg>
                    <span>{isSaving ? "Saving..." : isSaved ? "Saved!" : invoiceId ? "Update Draft" : "Save Draft"}</span>
                  </button>
                  <button
                    type="button"
                    className={styles.btnReviewInvoice}
                    onClick={() =>
                      setActiveStep((current) => (current === "review" ? "details" : "review"))
                    }
                    disabled={isHydrating || invoiceLoadFailed}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <line x1="22" y1="2" x2="11" y2="13"/>
                      <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                    </svg>
                    <span>{activeStep === "review" ? "Edit & Review" : "Review & send"}</span>
                  </button>
                </>
              )}
            </div>
            {formError ? (
              <span className={styles.fieldErrorMessage} role="alert">
                {formError}
              </span>
            ) : null}
          </div>

          {/* Stepper Bar */}
          {!isReadOnly && (
            <div className={styles.stepperBar}>
              <div className={styles.stepperSteps}>
                <button
                  type="button"
                  className={activeStep === "details" ? styles.stepActive : styles.stepInactive}
                  onClick={() => setActiveStep("details")}
                >
                  <span className={activeStep === "details" ? styles.stepNumberActive : styles.stepNumberInactive}>1</span>
                  <span>Invoice details</span>
                </button>
                <button
                  type="button"
                  className={activeStep === "review" ? styles.stepActive : styles.stepInactive}
                  onClick={() => setActiveStep("review")}
                >
                  <span className={activeStep === "review" ? styles.stepNumberActive : styles.stepNumberInactive}>2</span>
                  <span>Review &amp; send</span>
                </button>
              </div>
              {activeStep === "review" ? (
                <span className={styles.draftStatus}>
                  {`${invoiceStatus === "DRAFT" ? "Draft" : invoiceStatus} · ${invoiceNumber.trim() || "Draft"}${isSaved ? " · Saved just now" : ""}`}
                </span>
              ) : null}
            </div>
          )}

          {/* Form & Preview Grid */}
          {isReadOnly && (
            <p role="status" className={styles.typeSubtext}>
              This invoice is {invoiceStatus.toLowerCase()} and can be viewed or downloaded, but only drafts can be edited.
            </p>
          )}
          {activeStep === "review" && !isReadOnly ? (
            <div className={styles.reviewGrid}>
              <section className={`${styles.card} ${styles.reviewSummaryCard}`}>
                <div className={styles.reviewSummaryHeader}>
                  <h3>{invoiceNumber.trim() || "Draft"}</h3>
                  <button
                    type="button"
                    className={styles.btnSendPrimary}
                    onClick={handleReviewSendAction}
                    disabled={isSendingInvoice}
                  >
                    <span>
                      {isSendingInvoice
                        ? "Sending..."
                        : sendChannel === "link"
                          ? "Copy link"
                          : "Send"}
                    </span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <line x1="22" y1="2" x2="11" y2="13"/>
                      <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                    </svg>
                  </button>
                </div>

                <div className={styles.reviewSummaryRows}>
                  <div className={styles.reviewSummaryRow}>
                    <span className={styles.reviewSummaryLabel}>Bill to</span>
                    <div className={styles.reviewSummaryRight}>
                      <span className={styles.reviewSummaryValue}>
                        {selectedClient.name || "No client selected"}
                      </span>
                      {clientEmail.trim() || selectedClient.email ? (
                        <span className={styles.reviewSummarySub}>
                          {clientEmail.trim() || selectedClient.email}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className={styles.reviewSummaryRow}>
                    <span className={styles.reviewSummaryLabel}>Issued</span>
                    <span className={styles.reviewSummaryValue} suppressHydrationWarning>
                      {formatDate(issueDate)}
                    </span>
                  </div>

                  <div className={styles.reviewSummaryRow}>
                    <span className={styles.reviewSummaryLabel}>Due</span>
                    <span className={styles.reviewSummaryValue} suppressHydrationWarning>
                      {formatDate(dueDate)}
                    </span>
                  </div>

                  {items.map((item) => {
                    const qty = item.quantity > 0 ? item.quantity : 1;
                    const lineAmount = item.rate > 0 ? qty * item.rate : 0;
                    return (
                      <div key={item.id} className={styles.reviewSummaryRow}>
                        <span className={styles.reviewSummaryItemName}>
                          {item.description.trim() || "Item name required"}
                        </span>
                        <span className={styles.reviewSummaryValue}>
                          {displayMoney(lineAmount)}
                        </span>
                      </div>
                    );
                  })}

                  {previewCalculation.discountAmount > 0 ? (
                    <div className={styles.reviewSummaryRow}>
                      <span className={styles.reviewSummaryLabel}>Discount</span>
                      <span className={styles.reviewSummaryValue}>
                        −{displayMoney(previewCalculation.discountAmount)}
                      </span>
                    </div>
                  ) : null}

                  {previewCalculation.taxAmount > 0 ? (
                    <div className={styles.reviewSummaryRow}>
                      <span className={styles.reviewSummaryLabel}>
                        {taxLabel.trim() || `Tax (${taxPercent}%)`}
                      </span>
                      <span className={styles.reviewSummaryValue}>
                        {displayMoney(previewCalculation.taxAmount)}
                      </span>
                    </div>
                  ) : null}
                </div>

                <div className={styles.reviewSummaryTotalBlock}>
                  <span className={styles.reviewTotalLabel}>Total due</span>
                  <div className={styles.reviewTotalBottomRow}>
                    <button
                      type="button"
                      className={styles.reviewAttachmentPill}
                      onClick={() => {
                        setAutoDownloadPdf(true);
                        setPreviewModalOpen(true);
                      }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
                      </svg>
                      <span>{`${invoiceNumber.trim() || "Invoice"}.pdf · ${activeTemplateSchema.label}`}</span>
                    </button>
                    <strong className={styles.reviewTotalAmount}>
                      {displayMoney(previewCalculation.remainingBalance)}
                    </strong>
                  </div>
                </div>
              </section>

              <section className={`${styles.card} ${styles.reviewPreviewCard}`}>
                <div className={styles.cardHeader}>
                  <h3>Live preview</h3>
                  <button
                    type="button"
                    className={styles.btnExpandPreview}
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

                <div className={styles.reviewChannelTabs} role="tablist" aria-label="Delivery method">
                  {(
                    [
                      { id: "email", label: "Email" },
                      { id: "whatsapp", label: "WhatsApp" },
                      { id: "sms", label: "SMS" },
                      { id: "link", label: "Invoice link" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={sendChannel === tab.id}
                      className={`${styles.reviewChannelTab} ${
                        sendChannel === tab.id ? styles.reviewChannelTabActive : ""
                      }`}
                      onClick={() => setSendChannel(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {livePreviewContent}
              </section>
            </div>
          ) : (
          <fieldset
            disabled={isReadOnly}
            style={{ border: 0, margin: 0, minWidth: 0, padding: 0, width: "100%" }}
          >
          <div className={styles.layoutGrid}>
            {/* Form Column */}
            <div className={styles.formColumn}>
              {/* Card 1: Invoice Details */}
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h3>Invoice details</h3>
                </div>

                <div className={styles.fieldGroup}>
                  <label id="client-select-label" htmlFor="client-select" className={styles.fieldLabel}>Bill to</label>
                  <div className={styles.clientSelectRow}>
                    <div className={styles.selectWrap}>
                      <CustomSelect
                        id="client-select"
                        ariaLabel="Bill to"
                        ariaLabelledBy="client-select-label"
                        value={selectedClientId}
                        placeholder="Select a client (e.g. Olivia Rhye)"
                        isPlaceholder={!selectedClientId}
                        isError={shouldShowFormError("clientId")}
                        options={clientOptions.map((c) => ({ value: c.id, label: c.name }))}
                        open={openCustomSelect === "client"}
                        onToggle={() => setOpenCustomSelect((curr) => (curr === "client" ? null : "client"))}
                        onClose={() => setOpenCustomSelect(null)}
                        onBlur={() => trigger("clientId")}
                        onSelect={(val) => {
                          const chosen = clientOptions.find((c) => c.id === val);
                          setSelectedClientId(val);
                          setClientEmail(chosen?.email ?? "");
                          setValue("clientId", val, {
                            shouldValidate: isSubmitted || touchedFields.clientId,
                            shouldDirty: true,
                            shouldTouch: true,
                          });
                        }}
                      />
                    </div>
                  <button
                      type="button"
                      className={styles.btnNewClient}
                    onClick={() => {
                      setClientCreationError("");
                      setNewClientName("Acme Studio");
                      setNewClientEmail("hello@acmestudio.example");
                      setNewClientAddress("123 Market Street, San Francisco, CA 94103");
                      setNewClientPhone("2025550123");
                      setNewClientCountry("United States");
                      setNewClientPhoneCountry("US");
                      setIsNewClientOpen(true);
                    }}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                      <span>New client</span>
                    </button>
                  </div>
                  {shouldShowFormError("clientId") && (
                    <span className={styles.fieldError} role="alert">{errors.clientId?.message}</span>
                  )}
                </div>

                {/* Client Detail Sub-box */}
                <div className={styles.clientDetailsBox}>
                  <div className={styles.clientAvatar}>{selectedClient.initials}</div>
                  <div className={styles.clientInfo}>
                    <span className={styles.clientEmail}>{clientEmail.trim() || "No email set"}</span>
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
                      placeholder="e.g. INV-2026-000003"
                      autoComplete="off"
                      maxLength={20}
                      className={`${styles.textInput} ${shouldShowFormError("invoiceNumber") ? styles.inputError : ""}`}
                      value={invoiceNumber}
                      onChange={(e) => {
                        const sanitized = e.target.value.replace(/#/g, "-").slice(0, 20);
                        setInvoiceNumber(sanitized);
                        setInvoiceNumberEdited(true);
                        setValue("invoiceNumber", sanitized, { shouldValidate: isSubmitted || touchedFields.invoiceNumber, shouldDirty: true, shouldTouch: true });
                      }}
                      onBlur={() => {
                        const trimmed = invoiceNumber.trim();
                        setInvoiceNumber(trimmed);
                        setValue("invoiceNumber", trimmed, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                        trigger("invoiceNumber");
                      }}
                    />
                    {shouldShowFormError("invoiceNumber") && (
                      <span className={styles.fieldError} role="alert">{errors.invoiceNumber?.message}</span>
                    )}
                  </div>

                  <div className={styles.fieldGroup}>
                    <InvoiceDatePicker
                      id="issue-date"
                      label="Issue date"
                      value={issueDate}
                      onChange={(val) => {
                        setIssueDate(val);
                        setIssueDateEdited(true);
                        setValue("issueDate", val, { shouldValidate: isSubmitted || touchedFields.issueDate, shouldDirty: true, shouldTouch: true });
                        if (isSubmitted || touchedFields.issueDate || touchedFields.dueDate) trigger(["issueDate", "dueDate"]);
                      }}
                      triggerClassName={`${styles.datePickerTrigger} ${shouldShowFormError("issueDate") ? styles.inputError : ""}`}
                      labelClassName={styles.fieldLabel}
                      iconClassName={styles.calendarIconImg}
                    />
                    {shouldShowFormError("issueDate") && (
                      <span className={styles.fieldError} role="alert">{errors.issueDate?.message}</span>
                    )}
                  </div>

                  <div className={styles.fieldGroup}>
                    <InvoiceDatePicker
                      id="due-date"
                      label="Due date"
                      value={dueDate}
                      minIso={issueDate || undefined}
                      onChange={(val) => {
                        setDueDate(val);
                        setDueDateEdited(true);
                        setValue("dueDate", val, { shouldValidate: isSubmitted || touchedFields.dueDate, shouldDirty: true, shouldTouch: true });
                        if (isSubmitted || touchedFields.dueDate) trigger("dueDate");
                      }}
                      triggerClassName={`${styles.datePickerTrigger} ${shouldShowFormError("dueDate") ? styles.inputError : ""}`}
                      labelClassName={styles.fieldLabel}
                      iconClassName={styles.calendarIconImg}
                    />
                    {shouldShowFormError("dueDate") && (
                      <span className={styles.fieldError} role="alert">{errors.dueDate?.message}</span>
                    )}
                  </div>
                </div>
              </section>

              {/* Card 2: Items & services */}
              <section className={`${styles.card} ${styles.itemsCard}`}>
                <div className={styles.cardHeader}>
                  <h3>Items &amp; services</h3>
                  <CustomSelect
                    id="invoice-currency"
                    ariaLabel="Currency"
                    variant="pill"
                    value={currency}
                    options={SUPPORTED_CURRENCIES.map((code) => ({
                      value: code,
                      label: `${code} (${currencySymbol(code)})`,
                    }))}
                    open={openCustomSelect === "currency"}
                    onToggle={() => setOpenCustomSelect((curr) => (curr === "currency" ? null : "currency"))}
                    onClose={() => setOpenCustomSelect(null)}
                    onSelect={(nextCurrency) => setCurrency(nextCurrency)}
                  />
                </div>

                <div className={styles.itemsTable}>
                  <div className={styles.itemsHeader}>
                    <span>Item Name</span>
                    <span style={{ textAlign: "center" }}>QTY</span>
                    <span>RATE</span>
                    <span style={{ textAlign: "right" }}>AMOUNT</span>
                    <span></span>
                  </div>

                  {items.map((item, itemIndex) => {
                    const q = item.quantity > 0 ? item.quantity : 1;
                    const rowTotal = item.rate > 0 ? q * item.rate : 0;
                    const defaultDescPlaceholder = itemIndex === 0
                      ? "Brand strategy workshop"
                      : itemIndex === 1
                        ? "Visual identity refinements"
                        : "Item name";
                    const defaultQtyPlaceholder = itemIndex === 1 ? "3" : "1";
                    const defaultRatePlaceholder = itemIndex === 0 ? "500.00" : itemIndex === 1 ? "120.00" : "0.00";
                    const defaultAmountDisplay = itemIndex === 0
                      ? `${selectedCurrencySymbol}500.00`
                      : itemIndex === 1
                        ? `${selectedCurrencySymbol}360.00`
                        : `${selectedCurrencySymbol}0.00`;
                    const isRowEmpty = !item.description && !item.quantity && !item.rate;

                    return (
                      <div key={item.id} className={styles.itemBlock}>
                        <div className={styles.itemRow}>
                          <input
                            type="text"
                            aria-label="Item name"
                            placeholder={defaultDescPlaceholder}
                            maxLength={100}
                            className={styles.textInput}
                            value={item.description}
                            onChange={(e) =>
                              handleUpdateItem(item.id, "description", e.target.value.slice(0, 100))
                            }
                          />
                          <input
                            type="number"
                            aria-label="Quantity"
                            min="1"
                            step="any"
                            style={{ textAlign: "center" }}
                            placeholder={defaultQtyPlaceholder}
                            className={`${styles.textInput} ${styles.qtyInput}`}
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
                            <span className={styles.rateSymbol}>{selectedCurrencySymbol}</span>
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
                            {isRowEmpty ? defaultAmountDisplay : displayMoney(rowTotal)}
                          </span>
                          <button
                            type="button"
                            className={`${styles.btnDeleteRow} ${items.length <= 1 ? styles.btnDeleteRowDisabled : ""}`}
                            onClick={() => handleRemoveItem(item.id)}
                            aria-label="Delete item"
                            disabled={items.length <= 1}
                            title={items.length <= 1 ? "At least one item is required" : "Delete item"}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polyline points="3 6 5 6 21 6"/>
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            </svg>
                          </button>
                        </div>
                        {showTemplateFieldError(`items.${itemIndex}.description`) ??
                          showTemplateFieldError(`items.${itemIndex}.quantity`) ??
                          showTemplateFieldError(`items.${itemIndex}.unitPrice`)}
                        {itemIndex < items.length - 1 ? (
                          showSubdesc[item.id] ? (
                            <input
                              type="text"
                              placeholder="Additional description or item details..."
                              maxLength={MAX_SUBDESCRIPTION_LENGTH}
                              className={styles.textInput}
                              style={{ marginTop: 4, fontSize: "12.5px" }}
                              value={item.subDescription || ""}
                              onChange={(event) => handleUpdateItem(item.id, "subDescription", event.target.value)}
                            />
                          ) : (
                            <button
                              type="button"
                              className={styles.btnAddSubdesc}
                              onClick={() => toggleSubdesc(item.id)}
                            >
                              + Add another description
                            </button>
                          )
                        ) : null}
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
                {templateFieldErrors.items ? <span className={styles.fieldError} role="alert">{templateFieldErrors.items}</span> : null}

                {/* Discount & Tax Dropdowns */}
                {hasField("taxRate") && hasField("globalDiscountValue") && <div className={styles.summaryRow}>
                  <div className={styles.fieldGroup}>
                    <label id="discount-value-select-label" htmlFor="discount-value-select" className={styles.fieldLabel}>{fieldLabel("globalDiscountValue", "Discount")}</label>
                    <div className={styles.selectWrap}>
                      <CustomSelect
                        id="discount-value-select"
                        ariaLabel="Discount"
                        ariaLabelledBy="discount-value-select-label"
                        value={discountType === "FIXED" ? "FIXED" : String(discountPercent)}
                        isPlaceholder={!invoiceId && !discountOptionEdited}
                        options={[
                          { value: "0", label: "0%" },
                          { value: "5", label: "5%" },
                          { value: "10", label: "10%" },
                          { value: "15", label: "15%" },
                          { value: "20", label: "20%" },
                          { value: "FIXED", label: "Fixed amount" },
                        ]}
                        open={openCustomSelect === "discount"}
                        onToggle={() => setOpenCustomSelect((curr) => (curr === "discount" ? null : "discount"))}
                        onClose={() => setOpenCustomSelect(null)}
                        onSelect={(nextVal) => {
                          setDiscountOptionEdited(true);
                          if (nextVal === "FIXED") {
                            setDiscountType("FIXED");
                            clearTemplateFieldError("globalDiscountType");
                          } else {
                            setDiscountType("PERCENTAGE");
                            setDiscountPercent(Number(nextVal));
                            clearTemplateFieldError("globalDiscountType");
                            clearTemplateFieldError("globalDiscountValue");
                          }
                        }}
                      />
                    </div>
                    {discountType === "FIXED" && (
                      <input
                        id="discount-fixed-input"
                        type="number"
                        min="0"
                        step="any"
                        className={`${styles.textInput} ${styles.discountInputField}`}
                        aria-label="Fixed discount amount"
                        placeholder={`${selectedCurrencySymbol}0.00`}
                        value={discountPercent === 0 ? "" : discountPercent}
                        onChange={(event) => {
                          setDiscountPercent(event.target.value === "" ? 0 : Math.max(0, Number(event.target.value) || 0));
                          clearTemplateFieldError("globalDiscountValue");
                        }}
                      />
                    )}
                    {showTemplateFieldError("globalDiscountValue")}
                    {showTemplateFieldError("globalDiscountType")}
                  </div>

                  <div className={styles.fieldGroup}>
                    <label id="tax-select-label" htmlFor="tax-select" className={styles.fieldLabel}>{fieldLabel("taxRate", "Tax")}</label>
                    <div className={styles.selectWrap}>
                      <CustomSelect
                        id="tax-select"
                        ariaLabel="Tax"
                        ariaLabelledBy="tax-select-label"
                        value={String(taxPercent)}
                        isPlaceholder={!invoiceId && !taxOptionEdited}
                        options={[
                          { value: "0", label: "No tax (0%)" },
                          { value: "5", label: "VAT (5%)" },
                          { value: "10", label: "Sales Tax (10%)" },
                          { value: "18", label: "GST (18%)" },
                        ]}
                        open={openCustomSelect === "tax"}
                        onToggle={() => setOpenCustomSelect((curr) => (curr === "tax" ? null : "tax"))}
                        onClose={() => setOpenCustomSelect(null)}
                        onSelect={(nextVal) => {
                          setTaxPercent(Number(nextVal));
                          setTaxOptionEdited(true);
                          clearTemplateFieldError("taxRate");
                        }}
                      />
                    </div>
                    {showTemplateFieldError("taxRate")}
                  </div>
                </div>}

              </section>

              {/* Card 3: Payment & notes */}
              {(hasField("paymentTerms") || hasField("notes") || hasField("brandTagline")) && <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h3>Payment &amp; notes</h3>
                </div>

                {hasField("paymentTerms") && <div className={styles.paymentTermsRow}>
                  <div className={styles.fieldGroup}>
                    <label id="payment-terms-select-label" htmlFor="payment-terms-select" className={styles.fieldLabel}>{fieldLabel("paymentTerms", "Payment terms")}</label>
                    <div className={styles.selectWrap}>
                      <CustomSelect
                        id="payment-terms-select"
                        ariaLabel="Payment terms"
                        ariaLabelledBy="payment-terms-select-label"
                        value={paymentTerms}
                        isPlaceholder={!invoiceId && !paymentTermsEdited}
                        options={PAYMENT_TERMS.map((term) => ({ value: term.label, label: term.label }))}
                        open={openCustomSelect === "paymentTerms"}
                        onToggle={() => setOpenCustomSelect((curr) => (curr === "paymentTerms" ? null : "paymentTerms"))}
                        onClose={() => setOpenCustomSelect(null)}
                        onSelect={(nextTerm) => {
                          setPaymentTermsEdited(true);
                          applyPaymentTerm(nextTerm);
                          clearTemplateFieldError("paymentTerms");
                        }}
                      />
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label id="payment-method-select-label" htmlFor="payment-method-select" className={styles.fieldLabel}>{fieldLabel("paymentMethod", "Payment method")}</label>
                    <div className={styles.selectWrap}>
                      <CustomSelect
                        id="payment-method-select"
                        ariaLabel="Payment method"
                        ariaLabelledBy="payment-method-select-label"
                        value={paymentMethod}
                        isPlaceholder={!invoiceId && !paymentMethodEdited}
                        options={[
                          { value: "Bank transfer", label: "Bank transfer" },
                          { value: "Credit card", label: "Credit card" },
                          { value: "Stripe", label: "Stripe" },
                          { value: "PayPal", label: "PayPal" },
                          { value: "Cash", label: "Cash" },
                        ]}
                        open={openCustomSelect === "paymentMethod"}
                        onToggle={() => setOpenCustomSelect((curr) => (curr === "paymentMethod" ? null : "paymentMethod"))}
                        onClose={() => setOpenCustomSelect(null)}
                        onSelect={(nextMethod) => {
                          setPaymentMethod(nextMethod);
                          setPaymentMethodEdited(true);
                          clearTemplateFieldError("paymentTerms");
                        }}
                      />
                    </div>
                  </div>
                </div>}
                {showTemplateFieldError("paymentTerms")}
                {showTemplateFieldError("paymentMethod")}

                {templateKey !== "classic" && hasField("brandTagline") && (
                  <div className={styles.fieldGroup} style={{ marginTop: 14 }}>
                    <label htmlFor="brand-tagline-input" className={styles.fieldLabel}>{fieldLabel("brandTagline", "Brand tagline")}</label>
                    <input
                      id="brand-tagline-input"
                      type="text"
                      maxLength={getTemplateField(activeTemplateSchema, "brandTagline")?.validation?.maxLength ?? 255}
                      placeholder={activeTemplateSchema.labels.taglinePlaceholder}
                      className={styles.textInput}
                      value={brandTagline}
                      onChange={(e) => {
                        setBrandTagline(e.target.value.slice(0, 255));
                        clearTemplateFieldError("brandTagline");
                      }}
                    />
                    {showTemplateFieldError("brandTagline")}
                  </div>
                )}

                {hasField("notes") && <div className={styles.fieldGroup}>
                  <label htmlFor="notes-textarea" className={styles.fieldLabel}>{activeTemplateSchema.labels.notesLabel}</label>
                  <textarea
                    id="notes-textarea"
                    ref={noteTextareaRef}
                    rows={1}
                    maxLength={getTemplateField(activeTemplateSchema, "notes")?.validation?.maxLength ?? 500}
                    placeholder={activeTemplateSchema.labels.notesPlaceholder}
                    className={styles.textareaInput}
                    value={noteToClient}
                    onChange={(e) => {
                      const next = e.target.value.slice(0, 500).replace(/\n{3,}/g, "\n\n");
                      setNoteToClient(next);
                      clearTemplateFieldError("notes");
                    }}
                  />
                  {showTemplateFieldError("notes")}
                </div>}
              </section>}
            </div>

            {/* Right Preview & Customization Column */}
            <div className={styles.previewColumn}>
              {/* Card 1: Live Preview */}
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h3>Live preview</h3>
                  <button
                    type="button"
                    className={styles.btnExpandPreview}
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

                {livePreviewContent}
              </section>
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

              {/* Typography */}
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h3>Typography</h3>
                  <span className={styles.currencyIndicator}>Font styles</span>
                </div>

                <div className={styles.selectWrap}>
                  <CustomSelect
                    id="typography-select"
                    ariaLabel="Select typography"
                    value={fontPreset}
                    options={[
                      { value: "studio", label: "Aclonica" },
                      { value: "minimal", label: "Inter" },
                      { value: "bold", label: "Archivo Black" },
                      { value: "essential", label: "IBM Plex Sans" },
                      { value: "editorial", label: "Playfair Display" },
                      { value: "technical", label: "Space Grotesk" },
                      { value: "classic", label: "Cormorant Garamond" },
                      { value: "friendly", label: "Fraunces" },
                    ]}
                    open={openCustomSelect === "typography"}
                    onToggle={() => setOpenCustomSelect((curr) => (curr === "typography" ? null : "typography"))}
                    onClose={() => setOpenCustomSelect(null)}
                    onSelect={(nextPreset) => {
                      const preset = getInvoiceFontPreset(nextPreset);
                      setFontPreset(preset.id);
                    }}
                  />
                </div>

                <p className={styles.typeSubtext}>
                  Choose how your invoice reads. Changes appear instantly in the preview.
                </p>
              </section>
              </div>
            </div>
          </div>
          </fieldset>
          )}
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
                onClick={() => {
                  setIsNewClientOpen(false);
                  setClientErrors({});
                }}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateClient} noValidate style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Client / Company Name *</label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  placeholder="Client name"
                  className={`${styles.textInput} ${clientErrors.name ? styles.inputError : ""}`}
                  value={newClientName}
                  onChange={(e) => {
                    setNewClientName(e.target.value.slice(0, 60));
                    if (clientErrors.name) setClientErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                />
                {clientErrors.name && (
                  <span className={styles.fieldErrorMessage}>{clientErrors.name}</span>
                )}
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Email Address</label>
                <input
                  type="email"
                  maxLength={80}
                  placeholder="Email address"
                  className={`${styles.textInput} ${clientErrors.email ? styles.inputError : ""}`}
                  value={newClientEmail}
                  onChange={(e) => {
                    setNewClientEmail(e.target.value.slice(0, 80));
                    if (clientErrors.email) setClientErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  onBlur={() => {
                    const trimmed = newClientEmail.trim();
                    if (trimmed && !EMAIL_REGEX.test(trimmed)) {
                      setClientErrors((prev) => ({
                        ...prev,
                        email: "Please enter a valid email address",
                      }));
                    }
                  }}
                />
                {clientErrors.email && (
                  <span className={styles.fieldErrorMessage}>{clientErrors.email}</span>
                )}
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Address</label>
                <input
                  type="text"
                  maxLength={255}
                  placeholder="Street address"
                  className={`${styles.textInput} ${clientErrors.address ? styles.inputError : ""}`}
                  value={newClientAddress}
                  onChange={(event) => {
                    setNewClientAddress(event.target.value.slice(0, 255));
                    if (clientErrors.address) setClientErrors((prev) => ({ ...prev, address: undefined }));
                  }}
                />
                {clientErrors.address ? <span className={styles.fieldErrorMessage}>{clientErrors.address}</span> : null}
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Phone</label>
                <div className={`${styles.phoneInputRow} ${clientErrors.phone ? styles.inputError : ""}`}>
                  <div className={styles.phoneCountryPicker} ref={phoneCodeContainerRef}>
                    <button
                      type="button"
                      className={styles.phoneCountryCode}
                      aria-label="Choose country calling code"
                      aria-haspopup="listbox"
                      aria-expanded={isPhoneCodeDropdownOpen}
                      onClick={() => setIsPhoneCodeDropdownOpen((open) => !open)}
                    >
                      {newClientPhoneCountry ? (
                        <>
                          <span aria-hidden="true">{countryFlag(newClientPhoneCountry)}</span>
                          <span>{COUNTRIES.find((country) => country.iso2 === newClientPhoneCountry)?.dialCode}</span>
                        </>
                      ) : <span>Code</span>}
                      <span className={styles.phoneCodeChevron} aria-hidden="true">⌄</span>
                    </button>
                    {isPhoneCodeDropdownOpen && (
                      <div className={styles.phoneCodeDropdown}>
                        <label className={styles.phoneCodeSearch}>
                          <span aria-hidden="true">⌕</span>
                          <input
                            type="search"
                            autoFocus
                            value={phoneCodeSearch}
                            onChange={(event) => setPhoneCodeSearch(event.target.value)}
                            placeholder="Search"
                            aria-label="Search countries or calling codes"
                          />
                        </label>
                        <div className={styles.phoneCodeOptions} role="listbox" aria-label="Country calling codes">
                          {filteredPhoneCodeCountries.length ? filteredPhoneCodeCountries.map((country) => (
                            <button
                              type="button"
                              role="option"
                              aria-selected={newClientPhoneCountry === country.iso2}
                              className={`${styles.phoneCodeOption} ${newClientPhoneCountry === country.iso2 ? styles.phoneCodeOptionActive : ""}`}
                              key={country.iso2}
                              title={`${country.name} (${country.dialCode})`}
                              onClick={() => {
                                setNewClientPhoneCountry(country.iso2);
                                setNewClientCountry(country.name);
                                setIsPhoneCodeDropdownOpen(false);
                                setPhoneCodeSearch("");
                                if (clientErrors.phone) setClientErrors((prev) => ({ ...prev, phone: undefined }));
                              }}
                            >
                              <span aria-hidden="true">{countryFlag(country.iso2)}</span>
                              <span>{country.dialCode}</span>
                            </button>
                          )) : <span className={styles.phoneCodeNoResults}>No match</span>}
                        </div>
                      </div>
                    )}
                  </div>
                  <input
                    type="tel"
                    maxLength={15}
                    inputMode="tel"
                    placeholder="Phone number"
                    className={styles.phoneNumberInput}
                    value={newClientPhone}
                    onChange={(event) => {
                      const rawPhone = event.target.value.trim();
                      let digits = rawPhone.replace(/\D/g, "");
                      const selectedCountry = COUNTRIES.find((country) => country.iso2 === newClientPhoneCountry);
                      const pastedDialCode = selectedCountry?.dialCode.slice(1);
                      if (rawPhone.startsWith("+") && pastedDialCode && digits.startsWith(pastedDialCode)) {
                        digits = digits.slice(pastedDialCode.length);
                      }
                      setNewClientPhone(digits.slice(0, 15));
                      if (clientErrors.phone) setClientErrors((prev) => ({ ...prev, phone: undefined }));
                    }}
                  />
                </div>
                {clientErrors.phone && (
                  <span className={styles.fieldErrorMessage}>{clientErrors.phone}</span>
                )}
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Country</label>
                <div className={styles.countrySelectWrap} ref={countryContainerRef}>
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="Select or type country"
                    className={styles.countryInput}
                    value={newClientCountry}
                    onChange={(e) => {
                      const countryValue = e.target.value.slice(0, 60);
                      setNewClientCountry(countryValue);
                      setIsCountryDropdownOpen(true);
                      const match = COUNTRIES.find((country) => country.name.toLowerCase() === countryValue.trim().toLowerCase());
                      setNewClientPhoneCountry(match?.iso2 ?? "");
                    }}
                    onFocus={() => setIsCountryDropdownOpen(true)}
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    className={styles.countryChevronBtn}
                    onClick={() => setIsCountryDropdownOpen((prev) => !prev)}
                    tabIndex={-1}
                    aria-label="Toggle country list"
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      style={{
                        transform: isCountryDropdownOpen ? "rotate(180deg)" : "rotate(0deg)",
                        transition: "transform 0.2s ease",
                      }}
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  {isCountryDropdownOpen && (
                    <div className={styles.countryDropdownMenu} role="listbox">
                      {filteredCountries.length > 0 ? (
                        filteredCountries.map((country) => (
                          <button
                            key={country.iso2}
                            type="button"
                            className={`${styles.countryOption} ${newClientCountry.toLowerCase() === country.name.toLowerCase() ? styles.countryOptionActive : ""}`}
                            onClick={() => {
                              setNewClientCountry(country.name);
                              setNewClientPhoneCountry(country.iso2);
                              setIsCountryDropdownOpen(false);
                            }}
                          >
                            <span>{country.name}</span>
                            {newClientCountry.toLowerCase() === country.name.toLowerCase() && (
                              <span className={styles.countryCheckmark}>✓</span>
                            )}
                          </button>
                        ))
                      ) : (
                        <div className={styles.countryNoMatch}>No country found</div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.clientModalActions}>
                {clientCreationError && (
                  <span className={styles.fieldErrorMessage} role="alert">
                    {clientCreationError}
                  </span>
                )}
                <button
                  type="button"
                  className={styles.btnModalCancel}
                  onClick={() => {
                    setIsNewClientOpen(false);
                    setClientErrors({});
                  }}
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
              fallbackTheme={invoiceThemeSelection}
              taxLabel={taxLabel}
              workspaceInitials={workspaceInfo.initials}
              bankDetails={bankDetails}
              onSendEmail={
                invoiceId && invoiceSource === "backend"
                  ? async () => {
                      const result = await forwardInvoice(invoiceId, {
                        to: clientEmail.trim() || undefined,
                      });
                      setInvoiceStatus(result.invoice.status);
                      return {
                        sentTo: result.sentTo,
                        publicUrl: result.publicUrl,
                        status: result.invoice.status,
                      };
                    }
                  : undefined
              }
              onGetPublicLink={
                invoiceId && invoiceSource === "backend"
                  ? async () => {
                      const res = await getPublicLink(invoiceId);
                      return { publicUrl: res.publicUrl };
                    }
                  : undefined
              }
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
