"use client";

import QRCode from "qrcode";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "./CreateInvoiceDashboard.module.css";
import { createClient, listClients, type BackendClient } from "../../lib/api/clients";
import {
  createInvoice,
  forwardInvoice,
  getInvoice,
  getNextInvoiceNumber,
  listInvoices,
  getPublicLink,
  updateInvoiceStatus,
  InvoiceApiError,
  updateInvoice,
  type InvoiceDetail,
  type InvoiceSummary,
} from "../../lib/api/invoices";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { invoiceSchema, type InvoiceFormValues } from "../../lib/validations/invoice";
import {
  INVOICE_NUMBER_EXAMPLE,
  freeTextProblem,
  invoiceNumberProblem,
  normalizeGeneratedInvoiceNumber,
  isTwoDecimalInput,
  itemNameProblem,
} from "../../lib/validations/invoiceFields";
import { getValidAccessToken, getCachedAuthUser, restoreAuthSession } from "../../lib/auth/auth-api";
import { fetchUserProfile } from "../../lib/api/settings";
import { getSettings } from "../../services/settings";
import { readPreferences } from "../../lib/settings/preferences";
import { formatWorkspaceDisplay, formatOwnerName } from "../../lib/utils/workspace";
import NotificationBell from "../notifications/NotificationBell";
import { useWorkspaceSidebarState } from "../layout/WorkspaceSidebarState";
import AppProfileMenu from "../layout/AppProfileMenu";
import { calculateInvoice } from "../../lib/invoice/calculations";
import { compareIsoDates, isValidIsoDate } from "../../lib/invoice/dateInput";
import { getInvoiceFontPreset, isInvoiceTemplateId, SYSTEM_FONT_PRESETS } from "../../lib/invoice/theme";
import { readLogoFile } from "../../lib/invoice/logo";
import type { Invoice } from "../../lib/invoice/types";
import { formatCurrencyAmount, currencySymbol, SUPPORTED_CURRENCIES } from "../../lib/format/currency";
import InvoicePreview from "./InvoicePreview";
import PhoneCodeSelect from "./PhoneCodeSelect";
import { COUNTRIES } from "../../lib/countries";
import WhatsAppSendPanel from "./WhatsAppSendPanel";
import SmsSendPanel from "./SmsSendPanel";
import EmailSendPanel from "./EmailSendPanel";
import SendInvoiceModal, { InvoiceSentModal, type SentInvoice } from "./SendInvoiceModal";
import TemplatePickerModal from "../templates/TemplatePickerModal";
import { DEFAULT_GALLERY_TEMPLATE_ID, GALLERY_THEMES, isFixedGalleryLayout } from "../../lib/invoice/galleryTemplates";
import { createEmailShareUrl, createInvoiceShareContent } from "./invoiceSharing";
import InvoiceDatePicker from "./InvoiceDatePicker";
import { parseAppearance, type InvoiceAppearance } from "../../lib/invoice/appearance";
import { useConfirmation } from "../ui/ConfirmationProvider";
import { CreateInvoiceSkeleton, Skeleton } from "../ui/Skeleton";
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
const MAX_NOTES_LENGTH = 2000;
const MAX_NOTE_WORDS = 200;

/** Keeps only the first 200 words, leaving the text before them untouched. */
function limitNoteWords(value: string): string {
  const words = [...value.matchAll(/\S+/g)];
  if (words.length <= MAX_NOTE_WORDS) return value;
  const last = words[MAX_NOTE_WORDS - 1];
  return value.slice(0, (last.index ?? 0) + last[0].length);
}

function countNoteWords(value: string): number {
  return (value.match(/\S+/g) ?? []).length;
}
const MAX_ADDRESS_LENGTH = 4000;
const MAX_QUANTITY = 100_000;
const MAX_AMOUNT = 1_000_000_000;
/** Keys a number input accepts that make no sense for quantities and money. */
const BLOCKED_NUMBER_KEYS = ["e", "E", "+", "-"];

function clientNameProblem(name: string): string | undefined {
  if (!name) return "Client / Company Name is required.";
  if (name.length < 2) return "Name must be at least 2 characters.";
  if (!/\p{L}/u.test(name)) return "Name must include at least one letter.";
  return undefined;
}

function blockInvalidNumberKeys(event: React.KeyboardEvent<HTMLInputElement>) {
  if (BLOCKED_NUMBER_KEYS.includes(event.key)) event.preventDefault();
}

const PAYMENT_TERMS = [
  { label: "Due on receipt", days: 0 },
  { label: "Net 14 days", days: 14 },
  { label: "Net 30 days", days: 30 },
  { label: "Net 60 days", days: 60 },
] as const;

const PAYMENT_METHODS = ["Bank transfer", "Credit card", "Stripe", "PayPal", "Cash"] as const;
const STANDARD_TAX_RATES = [0, 5, 10, 18];

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

/** Example data shown in empty item rows. */
const SAMPLE_ROWS = [
  { description: "Brand strategy workshop", quantity: 1, rate: 500 },
  { description: "Visual identity refinements", quantity: 3, rate: 120 },
  { description: "Website design", quantity: 1, rate: 850 },
  { description: "Social media kit", quantity: 2, rate: 150 },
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
  return limitNoteWords(value.replace(/[ \t]+(?=\n)/g, "").replace(/\n{3,}/g, "\n\n").slice(0, MAX_NOTES_LENGTH));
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
  const nameProblem = itemNameProblem(item.description);
  if (nameProblem) errors.description = nameProblem;
  if (!Number.isFinite(item.quantity) || item.quantity < 1) {
    errors.quantity = item.quantity === 0 ? "Add a quantity" : "Quantity must be at least 1";
  }
  if (!(item.rate > 0)) errors.rate = item.rate === 0 ? "Add a rate" : "Rate must be greater than 0";
  const discountValue = item.discountValue ?? 0;
  if (discountValue < 0) errors.discountValue = "Discount cannot be negative";
  return errors;
}


/** A sample QR (not a real payment link), drawn as one crisp SVG path of horizontal runs. */
function buildSampleQr(): { size: number; path: string } {
  const qr = QRCode.create("INVOICE XD", { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const data = qr.modules.data;
  let path = "";
  for (let y = 0; y < size; y += 1) {
    let x = 0;
    while (x < size) {
      if (!data[y * size + x]) {
        x += 1;
        continue;
      }
      let end = x;
      while (end < size && data[y * size + end]) end += 1;
      path += `M${x} ${y}h${end - x}v1h-${end - x}z`;
      x = end;
    }
  }
  return { size, path };
}

const SAMPLE_QR = buildSampleQr();

interface CustomSelectOption {
  value: string;
  label: string;
  /** Shows the option in the font it selects. */
  fontFamily?: string;
  /** Secondary line under the label (e.g. an email). */
  description?: string;
  /** Initials shown in a round badge before the label. */
  avatar?: string;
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
          // A list opened near the bottom of the screen is brought into view.
          ref={(menu) => menu?.scrollIntoView({ block: "nearest" })}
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
                <span className={styles.customSelectOptionMain}>
                  {option.avatar ? <span className={styles.customSelectAvatar} aria-hidden="true">{option.avatar}</span> : null}
                  <span className={styles.customSelectOptionText}>
                    <span style={option.fontFamily ? { fontFamily: option.fontFamily } : undefined}>{option.label}</span>
                    {option.description ? <small>{option.description}</small> : null}
                  </span>
                </span>
                {isSelected ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
    getFieldState,
    formState: { errors, isDirty, isSubmitted, isValid, touchedFields, dirtyFields },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    mode: "onTouched",
    defaultValues: {
      clientId: "",
      invoiceNumber: "",
      issueDate: todayIso,
      dueDate: initialDueIso,
    },
  });

  function shouldShowFormError(field: keyof InvoiceFormValues): boolean {
    return Boolean(!dismissed[field] && errors[field] && (isSubmitted || itemsSubmitted || touchedFields[field] || dirtyFields[field]));
  }

  const [clientOptions, setClientOptions] = useState<ClientOption[]>([]);
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [invoiceSource, setInvoiceSource] = useState<InvoiceSource | null>(null);
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceDetail["status"]>("DRAFT");
  const [isHydrating, setIsHydrating] = useState(true);
  const [invoiceLoadFailed, setInvoiceLoadFailed] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  // "Use template" from the Templates page links here with ?picker=1 so the template section opens straight away.
  const [templatePickerOpen, setTemplatePickerOpen] = useState(
    () => searchParams.get("picker") === "1" && !searchParams.get("id"),
  );
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [clientEmail, setClientEmail] = useState<string>("");
  const [invoiceNumber, setInvoiceNumber] = useState<string>("");
  const [invoiceNumberEdited, setInvoiceNumberEdited] = useState(false);
  const [invoiceNumberDuplicate, setInvoiceNumberDuplicate] = useState(false);
  const [issueDateEdited, setIssueDateEdited] = useState(false);
  const [dueDateEdited, setDueDateEdited] = useState(false);
  const [issueDate, setIssueDate] = useState<string>(todayIso);
  const [dueDate, setDueDate] = useState<string>(initialDueIso);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [discountType, setDiscountType] = useState<"PERCENTAGE" | "FIXED">("PERCENTAGE");
  const [discountOptionEdited, setDiscountOptionEdited] = useState(false);
  const [taxPercent, setTaxPercent] = useState<number>(0);
  const [taxOptionEdited, setTaxOptionEdited] = useState(false);
  const [discountCustom, setDiscountCustom] = useState(false);
  const [taxCustom, setTaxCustom] = useState(false);
  // A saved value that is not one of the presets shows as Custom.
  const discountIsCustom =
    discountType !== "FIXED" &&
    (discountCustom || ![0, 5, 10, 15, 20].includes(Math.round(discountPercent * 100) / 100));
  const taxIsCustom = taxCustom || ![0, 5, 10, 18].includes(Math.round(taxPercent * 100) / 100);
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
    "client" | "currency" | "discount" | "tax" | "paymentTerms" | "paymentMethod" | "typography" | "layout" | null
  >(null);
  const [activeStep, setActiveStep] = useState<"details" | "review">("details");
  const [sendChannel, setSendChannel] = useState<"email" | "whatsapp" | "sms" | "link">("email");
  const [isSendingInvoice, setIsSendingInvoice] = useState(false);
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [sentInvoice, setSentInvoice] = useState<SentInvoice | null>(null);
  const silentSaveRef = useRef(false);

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
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false);
  const countryContainerRef = useRef<HTMLDivElement>(null);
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

  // Item validation gating
  const [showSubdesc, setShowSubdesc] = useState<Record<string, boolean>>({});
  const [itemsSubmitted, setItemsSubmitted] = useState(false);
  // Errors go away once the user leaves the field, and come back on the next save or review.
  const [dismissed, setDismissed] = useState<Record<string, boolean>>({});
  const hideError = (key: string) => setDismissed((current) => (current[key] ? current : { ...current, [key]: true }));
  const showError = (key: string) => setDismissed((current) => (current[key] ? { ...current, [key]: false } : current));
  const [numberBlurred, setNumberBlurred] = useState(false);
  const [touchedItems, setTouchedItems] = useState<Record<string, boolean>>({});

  const [brandTaglineEdited, setBrandTaglineEdited] = useState(false);
  const [whatsappCountry, setWhatsappCountry] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [accentColor, setAccentColor] = useState<string>("#F7F2E9");
  const [templateKey, setTemplateKey] = useState<string>(
    () => (isInvoiceTemplateId(requestedTemplateKey) ? requestedTemplateKey : DEFAULT_GALLERY_TEMPLATE_ID),
  );
  useEffect(() => {
    if (searchParams.get("id") || !isInvoiceTemplateId(requestedTemplateKey)) return;
    setTemplateKey(requestedTemplateKey);
  }, [requestedTemplateKey, searchParams]);
  const [fontPreset, setFontPreset] = useState<string>("studio");
  // Layout and colour theme are the two halves of a gallery-<layout>-<theme> template id.
  const galleryParts = useMemo(() => {
    const match = /^gallery-(classic|banner|side|min|ochre|indigo|blueprint|rose|lime|teal|violet|midnight|sunset|beige|terracotta|forest|charcoal|blue)-(.+)$/.exec(templateKey) ?? /^gallery-(classic|banner|side|min)-(.+)$/.exec(DEFAULT_GALLERY_TEMPLATE_ID)!;
    return { layout: match[1], theme: match[2] };
  }, [templateKey]);
  const [brandTagline, setBrandTagline] = useState<string>("Design with purpose.");
  const [logoUrl, setLogoUrl] = useState("");
  const [appearance, setAppearance] = useState<InvoiceAppearance>({});
  // Whether the saved invoice has colour choices, so that removing them is sent as an explicit null.
  const hasSavedAppearance = useRef(false);
  const hasSavedLogo = useRef(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [savedDraftId, setSavedDraftId] = useState<string | null>(null);
  const [savedDigest, setSavedDigest] = useState<string>("");
  const [formError, setFormErrorState] = useState<string>("");
  // Form problems show as a toast, so the header never shifts.
  const setFormError = useCallback((message: string) => {
    setFormErrorState(message);
    if (message) showToast(message, { type: "error" });
  }, [showToast]);
  const [autoDownloadPdf, setAutoDownloadPdf] = useState<boolean>(false);
  const { isMobileOpen: mobileNavigationOpen, toggleMobileOpen: toggleMobileNavigation } = useWorkspaceSidebarState();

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
          workspaceSettings.brandTagline ?? "Design with purpose.",
        );
        if (workspaceSettings.defaultTaxRate !== null && workspaceSettings.defaultTaxRate !== undefined) {
          const rate = Number(workspaceSettings.defaultTaxRate);
          setTaxPercent(rate <= 1 && rate > 0 ? rate * 100 : rate);
          // A default of 0% still shows dimmed, like an untouched field.
          if (rate > 0) setTaxOptionEdited(true);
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
        // Defaults chosen on the Settings page.
        const preferences = readPreferences(profile.status === "fulfilled" ? profile.value?.organizationId ?? "" : "");
        const term = PAYMENT_TERMS.find((option) => option.label === preferences.paymentTerms);
        if (term) {
          const defaultDue = addDaysIso(todayIso, term.days);
          setPaymentTerms(term.label);
          setDueDate(defaultDue);
          setValue("dueDate", defaultDue);
        }
        if (isInvoiceTemplateId(preferences.templateKey) && !isInvoiceTemplateId(searchParams.get("template"))) {
          setTemplateKey(preferences.templateKey);
        }
        if (nextNumber.status === "fulfilled" && nextNumber.value) {
          const formattedNumber = normalizeGeneratedInvoiceNumber(nextNumber.value);
          setInvoiceNumber(formattedNumber);
          setValue("invoiceNumber", formattedNumber);
        } else {
          const prefix = workspaceSettings?.invoicePrefix?.replace(/[^a-zA-Z0-9-]/g, "").replace(/-+$/, "") || "INV";
          const number = `${prefix}-${String(new Date().getUTCFullYear()).slice(-2)}-01`;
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
          setFormErrorState(loadError);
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
          setLogoUrl(detail.senderLogoUrl ?? "");
          hasSavedLogo.current = Boolean(detail.senderLogoUrl);
          hasSavedAppearance.current = Boolean(parseAppearance(detail.appearance));
          setAppearance(parseAppearance(detail.appearance) ?? {});
          setFontPreset(detail.fontKey || "studio");
          setTemplateKey(detail.templateKey || DEFAULT_GALLERY_TEMPLATE_ID);
          setAccentColor(detail.accentColor || getInvoiceFontPreset("studio").accent);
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

    const nameProblem = clientNameProblem(trimmedName);
    if (nameProblem) errors.name = nameProblem;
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
      setValue("clientId", newClient.id, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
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

  // Start the WhatsApp number from the selected client's saved phone.
  useEffect(() => {
    const saved = (selectedClient.phone ?? "").replace(/[^\d+]/g, "");
    const matches = saved.startsWith("+")
      ? COUNTRIES.filter((country) => saved.startsWith(country.dialCode))
          .sort((a, b) => b.dialCode.length - a.dialCode.length)
      : [];
    const best = matches.filter((country) => country.dialCode === matches[0]?.dialCode);
    const match =
      best.find((country) => country.name === selectedClient.country) ??
      best.find((country) => country.iso2 === "US") ??
      best[0];
    setWhatsappCountry(match?.iso2 ?? COUNTRIES.find((country) => country.name === selectedClient.country)?.iso2 ?? "");
    setWhatsappNumber(match ? saved.slice(match.dialCode.length) : saved.replace(/\D/g, ""));
  }, [selectedClient.phone, selectedClient.country]);

  const invoiceThemeSelection = useMemo(
    () => ({ template: templateKey, fontPreset, accentColor }),
    [templateKey, fontPreset, accentColor],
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

  // Untouched extra rows are ignored; the first row is required when every row is blank.
  const itemValidation = useMemo(() => {
    const isBlank = (item: ItemRow) => !item.description.trim() && !item.rate && !item.quantity;
    const allBlank = items.every(isBlank);
    return items.map((item, index) => (isBlank(item) && !(allBlank && index === 0) ? {} : validateItem(item)));
  }, [items]);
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
      logoUrl,
      appearance,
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
      logoUrl,
      appearance,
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
      sender: { name: workspaceName, tagline: brandTagline || undefined, logoUrl: logoUrl || undefined },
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
      appearance: parseAppearance(appearance),
    }),
    [
      workspaceName,
      appearance,
      logoUrl,
      brandTagline,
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
  // Saved invoices keep their old number; the format applies once it is typed.
  const numberFormatProblem = invoiceNumberEdited ? invoiceNumberProblem(invoiceNumber) : undefined;
  // Numbers already used by other invoices, fetched once and refreshed when the field is left.
  const usedNumbersRef = useRef<{ id: string; number: string }[] | null>(null);
  const numberCheckTimer = useRef<number | undefined>(undefined);
  const numberCheckRequest = useRef(0);
  async function loadUsedNumbers() {
    let localNumbers: { id: string; number: string }[] = [];
    try {
      const raw = localStorage.getItem("invoicestudio_local_invoices");
      const records: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(records)) {
        localNumbers = records.flatMap((record) =>
          record && typeof record.invoiceNumber === "string"
            ? [{ id: String(record.id ?? ""), number: record.invoiceNumber.toLowerCase() }]
            : [],
        );
      }
    } catch {
      localNumbers = [];
    }
    try {
      const workspaceNumbers = (await listInvoices()).map((item) => ({
        id: item.id,
        number: item.invoiceNumber.toLowerCase(),
      }));
      usedNumbersRef.current = [...workspaceNumbers, ...localNumbers];
    } catch {
      usedNumbersRef.current = localNumbers;
    }
  }
  function checkNumberTaken(value: string, refresh = false) {
    window.clearTimeout(numberCheckTimer.current);
    const request = ++numberCheckRequest.current;
    if (invoiceNumberProblem(value)) {
      setInvoiceNumberDuplicate(false);
      return;
    }
    const run = async () => {
      if (refresh || !usedNumbersRef.current) await loadUsedNumbers();
      const normalized = value.trim().toLowerCase();
      const taken = usedNumbersRef.current?.some((item) => item.number === normalized && item.id !== invoiceId);
      if (request === numberCheckRequest.current) setInvoiceNumberDuplicate(Boolean(taken));
    };
    // The list is loaded when the page opens, so the check is instant.
    void run();
  }
  useEffect(() => {
    void loadUsedNumbers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const showNumberFormat = Boolean(numberFormatProblem) && !dismissed.invoiceNumber && (itemsSubmitted || numberBlurred);
  const taglineProblem = freeTextProblem(brandTagline, "Brand tagline");
  const noteProblem = freeTextProblem(noteToClient, "Notes");
  const discountProblem = discountType === "FIXED" && discountPercent > previewCalculation.subtotal
    ? "Discount cannot be more than the subtotal."
    : undefined;
  const extraFieldProblem = numberFormatProblem ?? discountProblem ?? taglineProblem ?? noteProblem;
  const discountAmount = previewCalculation.discountAmount;
  const taxAmount = previewCalculation.taxAmount;
  const totalDue = previewCalculation.totalAmount;


  function handleAddItem() {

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
    showError("row:" + id);

    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        if (field === "description") return { ...item, description: String(value).slice(0, MAX_ITEM_NAME_LENGTH) };
        if (field === "subDescription") return { ...item, subDescription: String(value).slice(0, MAX_SUBDESCRIPTION_LENGTH) };
        if (field === "quantity") return { ...item, quantity: Math.min(MAX_QUANTITY, Number(value) || 0) };
        if (field === "rate") return { ...item, rate: Math.min(MAX_AMOUNT, Math.max(0, Number(value) || 0)) };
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

  /** Returns the server invoice id when the draft was saved to the workspace. */
  async function handleSaveDraft(values: InvoiceFormValues): Promise<string | undefined> {
    let serverId: string | undefined;
    const isUpdatingDraft = Boolean(invoiceId);
    setFormError("");
    setItemsSubmitted(true);
    setDismissed({});
    let savedInvoiceId = invoiceId;
    let token: string | null = null;
    try {
      token = await getValidAccessToken();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not restore your session.");
      return;
    }
    if (hasItemValidationErrors) {
      const firstError = itemValidation.find((error) => Object.keys(error).length > 0);
      setFormError(firstError?.description ?? firstError?.quantity ?? firstError?.rate ?? "Check the invoice items.");
      return;
    }
    if (extraFieldProblem) {
      setFormError(extraFieldProblem);
      return;
    }
    if (invoiceSource !== "local" && !token) {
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
    if (!token) {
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
          senderLogoUrl: logoUrl || null,
          appearance: parseAppearance(appearance) ?? null,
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
        // Logo and colours are only sent when used, so saving still works against a server without these
        // fields. null clears a value that was saved earlier.
        ...(logoUrl ? { senderLogoUrl: logoUrl } : hasSavedLogo.current ? { senderLogoUrl: null } : {}),
        ...(parseAppearance(appearance)
          ? { appearance: parseAppearance(appearance) }
          : hasSavedAppearance.current ? { appearance: null } : {}),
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
        if (invoiceId && invoiceSource === "local") {
          // The draft now lives in the workspace, so drop the browser-only copy.
          const records = JSON.parse(localStorage.getItem("invoicestudio_local_invoices") ?? "[]") as Array<{ id?: string }>;
          localStorage.setItem("invoicestudio_local_invoices", JSON.stringify(records.filter((record) => record.id !== invoiceId)));
        }
        serverId = saved.id;
        setInvoiceId(saved.id);
        setInvoiceSource("backend");
        setInvoiceStatus(saved.status);
      } catch (error) {
        if (error instanceof InvoiceApiError) {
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
        } else {
          const message = error instanceof Error ? error.message : "Failed to save invoice.";
          setFormError(message);
        }
        setIsSaving(false);
        return;
      }
    }

    setSavedDraftId(invoiceId);
    setSavedDigest(currentDigest);
    setIsSaved(true);
    setIsSaving(false);
    if (!silentSaveRef.current) {
      showToast(isUpdatingDraft ? "Invoice updated successfully." : "Invoice created successfully.", {
        type: "success",
      });
    }
    return serverId;
  }

  async function saveBeforeSend() {
    let id: string | undefined;
    silentSaveRef.current = true;
    try {
      await handleSubmit(async (values) => {
        id = await handleSaveDraft(values);
      })();
    } finally {
      silentSaveRef.current = false;
    }
    return id;
  }

  /** Review & send opens only once every required field is valid. */
  async function goToReview() {
    setItemsSubmitted(true);
    setDismissed({});
    const fieldsValid = await trigger(undefined, { shouldFocus: true });
    if (!fieldsValid || hasItemValidationErrors || extraFieldProblem) {
      setActiveStep("details");
      // Say what is wrong, not only that something is.
      const fieldLabels: [keyof InvoiceFormValues, string][] = [
        ["clientId", "Select a client"],
        ["invoiceNumber", "Check the invoice number"],
        ["issueDate", "Check the issue date"],
        ["dueDate", "Check the due date"],
      ];
      const firstField = fieldLabels.find(([name]) => getFieldState(name).invalid);
      const message = firstField
        ? `${firstField[1]} before you continue.`
        : hasItemValidationErrors
          ? "Complete the invoice items before you continue."
          : extraFieldProblem ?? "Please fix the highlighted fields first.";
      showToast(message, { type: "error" });
      return;
    }
    setFormError("");
    setActiveStep("review");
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

  const whatsappClientName = selectedClient.name.trim().split(/\s+/)[0] || "there";
  const whatsappInvoiceNumber = invoiceNumber.trim() || "Draft";

  function openInvoicePdf() {
    setAutoDownloadPdf(true);
    setPreviewModalOpen(true);
  }

  const smsMessage = `Hi ${whatsappClientName}, ${whatsappInvoiceNumber} for ${displayMoney(previewCalculation.remainingBalance)} is ready:`;

  /** The chosen number as international digits, or null after telling the user what is missing. */
  function phoneRecipient(): string | null {
    const dialDigits = COUNTRIES.find((country) => country.iso2 === whatsappCountry)?.dialCode.replace(/\D/g, "") ?? "";
    let national = whatsappNumber.replace(/^0+/, "");
    // Drop a country code typed or pasted into the number field as well.
    if (dialDigits && national.startsWith(dialDigits) && national.length - dialDigits.length >= 9) {
      national = national.slice(dialDigits.length).replace(/^0+/, "");
    }
    if (!dialDigits || national.length < 6) {
      showToast("Choose a country code and enter the phone number.", { type: "error" });
      return null;
    }
    return `${dialDigits}${national}`;
  }

  /** Issues the invoice if needed and hands its public PDF link to \`deliver\`. */
  async function sendInvoiceLink(deliver: (link: string) => void | Promise<void>) {
    if (!invoiceId || invoiceSource !== "backend") {
      showToast("Save Draft first so the message can include the invoice link.", { type: "error" });
      return;
    }
    const isDraft = invoiceStatus === "DRAFT";
    setIsSendingInvoice(true);
    try {
      // Only issued invoices can have a public link.
      if (isDraft) await updateInvoiceStatus(invoiceId, "SENT");
      const { publicUrl } = await getPublicLink(invoiceId);
      if (isDraft) setInvoiceStatus("SENT");
      await deliver(`${publicUrl}?pdf=1`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not create the invoice link.", { type: "error" });
    } finally {
      setIsSendingInvoice(false);
    }
  }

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
          setSentInvoice({ channel: "email", link: `${result.publicUrl}?pdf=1` });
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
      const recipient = phoneRecipient();
      if (!recipient) return;
      await sendInvoiceLink((link) => {
        // *text* is WhatsApp's bold syntax.
        const tagline = brandTagline.trim();
        const message = encodeURIComponent([
          `Hi ${whatsappClientName} 👋`,
          `Your invoice from *${workspaceInfo.name}* is ready.`,
          "",
          `🧾 *Invoice:* ${whatsappInvoiceNumber}`,
          `💵 *Amount due:* ${displayMoney(previewCalculation.remainingBalance)}`,
          `📅 *Due date:* ${formatDate(dueDate)}`,
          "",
          "📄 *View & download your PDF:*",
          link,
          "",
          "Thank you for your business!",
          `*${workspaceInfo.name}*`,
          ...(tagline ? [`_${tagline}_`] : []),
        ].join("\n"));
        // Desktop goes straight to the chat in WhatsApp Web; phones open the app.
        const chatUrl = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
          ? `https://wa.me/${recipient}?text=${message}`
          : `https://web.whatsapp.com/send?phone=${recipient}&text=${message}`;
        const chat = window.open(chatUrl, "_blank");
        if (!chat) {
          window.location.assign(chatUrl);
          return;
        }
        chat.opener = null;
        setSentInvoice({ channel: "whatsapp", link });
      });
      return;
    }

    if (sendChannel === "sms") {
      const recipient = phoneRecipient();
      if (!recipient) return;
      await sendInvoiceLink(async (link) => {
        const text = `${smsMessage} ${link}`;
        // Computers without an SMS app can paste the copied text instead.
        await navigator.clipboard?.writeText(text).catch(() => undefined);
        window.location.href = `sms:+${recipient}?body=${encodeURIComponent(text)}`;
        setSentInvoice({ channel: "sms", link });
      });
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

  // Until the workspace's saved template and defaults are loaded, show a
  // placeholder page instead of flashing the default template.
  const livePreviewContent = isHydrating ? (
    <div className={styles.compactPreviewEmbed} aria-busy="true" aria-label="Loading preview">
      <Skeleton height="auto" radius={6} style={{ display: "block", aspectRatio: "1 / 1.414" }} />
    </div>
  ) : (
    <InvoicePreview
      compact
      hideToolbar
      sectionClassName={styles.compactPreviewEmbed}
      viewportClassName={styles.compactPreviewViewport}
      fitWidth
      invoice={previewInvoice}
      calculation={previewCalculation}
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
        : "Invoice PDF"
      : "Create Invoice";
  }, [invoiceId, invoiceStatus]);

  const shouldRedirectReadOnlyInvoice = Boolean(
    invoiceId &&
      invoiceStatus !== "DRAFT" &&
      searchParams.get("download") !== "1" &&
      searchParams.get("whatsapp") !== "1",
  );

  useEffect(() => {
    if (!isHydrating && shouldRedirectReadOnlyInvoice) {
      router.replace("/dashboard");
    }
  }, [isHydrating, router, shouldRedirectReadOnlyInvoice]);

  if (searchParams.get("id") && isHydrating) {
    return <CreateInvoiceSkeleton />;
  }

  if (shouldRedirectReadOnlyInvoice) {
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
    <div className={`${styles.dashboard} app-workspace-pane`}>
      {/* Main Content Area */}
      <main className={styles.main}>
        {/* Topbar */}
        <header className="dash-topbar">
          <label className="dash-global-search">
            <img src="/figma/dashboard/table-search.svg" alt="" />
            <input
              type="search"
              placeholder="Search by invoice number, client name, email or company"
              aria-label="Search all invoices and clients"
            />
          </label>
          <div className="dash-topbar-actions">
            <button
              type="button"
              className="dash-mobile-menu"
              aria-label={mobileNavigationOpen ? "Close workspace navigation" : "Open workspace navigation"}
              aria-expanded={mobileNavigationOpen}
              onClick={toggleMobileNavigation}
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
              <h1>{invoiceId ? invoiceStatus === "DRAFT" ? "Edit Draft Invoice" : "Invoice PDF" : "Create Invoice"}</h1>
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
                    onClick={handleSubmit(handleSaveDraft, () => { setItemsSubmitted(true); setDismissed({}); })}
                    disabled={isSaving || isHydrating || invoiceLoadFailed}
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
                    onClick={() => {
                      if (activeStep === "review") {
                        if (sendChannel === "link") void handleReviewSendAction();
                        else setSendModalOpen(true);
                      } else void goToReview();
                    }}
                    disabled={isHydrating || invoiceLoadFailed || (activeStep === "review" && isSendingInvoice)}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <line x1="22" y1="2" x2="11" y2="13"/>
                      <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                    </svg>
                    <span>
                      {activeStep !== "review"
                        ? "Review & send"
                        : isSendingInvoice
                          ? "Sending..."
                          : sendChannel === "link"
                            ? "Copy link"
                            : "Send"}
                    </span>
                  </button>
                </>
              )}
            </div>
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
                  onClick={() => void goToReview()}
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
              This invoice is {invoiceStatus.toLowerCase()}. Only draft invoices can be edited.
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
                    onClick={() => setActiveStep("details")}
                  >
                    <span>Edit &amp; Review</span>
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
                      <span>{`${invoiceNumber.trim() || "Invoice"}.pdf · Invoice`}</span>
                    </button>
                    <strong className={styles.reviewTotalAmount}>
                      {displayMoney(previewCalculation.remainingBalance)}
                    </strong>
                  </div>
                </div>
              </section>

              <div className={styles.reviewPreviewColumn}>
              <section className={`${styles.card} ${styles.reviewPreviewCard}`}>
                <div className={styles.cardHeader}>
                  <h3>Live preview</h3>
                  {sendChannel !== "whatsapp" && sendChannel !== "sms" ? (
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
                  ) : null}
                </div>

                <div className={styles.reviewChannelTabs} role="tablist" aria-label="Delivery method">
                  {(
                    [
                      { id: "email", label: "Email" },
                      { id: "whatsapp", label: "WhatsApp" },
                      { id: "sms", label: "SMS" },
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

                <div className={styles.reviewPanelShrink}>
                {sendChannel === "whatsapp" ? (
                  <WhatsAppSendPanel
                    countries={COUNTRIES}
                    country={whatsappCountry}
                    number={whatsappNumber}
                    onCountryChange={setWhatsappCountry}
                    onNumberChange={setWhatsappNumber}
                    senderName={workspaceInfo.name}
                    senderPhotoURL={userPhotoURL}
                    clientName={whatsappClientName}
                    invoiceNumber={whatsappInvoiceNumber}
                    amount={displayMoney(previewCalculation.remainingBalance)}
                    dueDate={formatDate(dueDate)}
                    tagline={brandTagline}
                    accentColor={accentColor}
                    onOpenPdf={openInvoicePdf}
                  />
                ) : sendChannel === "sms" ? (
                  <SmsSendPanel
                    countries={COUNTRIES}
                    country={whatsappCountry}
                    number={whatsappNumber}
                    onCountryChange={setWhatsappCountry}
                    onNumberChange={setWhatsappNumber}
                    senderName={workspaceInfo.name}
                    message={smsMessage}
                  />
                ) : sendChannel === "email" ? (
                  <EmailSendPanel
                    businessName={workspaceInfo.name}
                    tagline={brandTagline}
                    clientName={selectedClient.name}
                    clientEmail={clientEmail.trim() || selectedClient.email || ""}
                    invoiceNumber={whatsappInvoiceNumber}
                    amount={displayMoney(previewCalculation.remainingBalance)}
                    dueDate={formatDate(dueDate)}
                  />
                ) : (
                  livePreviewContent
                )}
                </div>
              </section>
              {sendChannel === "email" || sendChannel === "whatsapp" || sendChannel === "sms" ? (
                <div className={styles.reviewActionBar}>
                  <button
                    type="button"
                    className={styles.reviewActionPrimary}
                    onClick={handleReviewSendAction}
                    disabled={isSendingInvoice}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <line x1="22" y1="2" x2="11" y2="13"/>
                      <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                    </svg>
                    <span>{isSendingInvoice ? "Sending..." : "Send Selected"}</span>
                  </button>
                  <button type="button" className={styles.reviewActionSecondary} onClick={openInvoicePdf}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>
                    </svg>
                    <span>Export PDF</span>
                  </button>
                </div>
              ) : null}
              </div>
            </div>
          ) : (
          <fieldset
            disabled={isReadOnly}
            style={{ border: 0, margin: 0, minWidth: 0, padding: 0, width: "100%" }}
          >
          <div className={styles.layoutGrid}>
            {/* Form Column */}
            <div
              className={styles.formColumn}
              onKeyDown={(e) => {
                // Like any professional form: Enter leaves the field (Shift+Enter keeps a new line in Notes).
                if (e.key !== "Enter" || e.defaultPrevented || e.nativeEvent.isComposing) return;
                const target = e.target as HTMLElement;
                const isTextarea = target.tagName === "TEXTAREA";
                const isTextInput = target instanceof HTMLInputElement && ["text", "number", "email", "tel", "search", ""].includes(target.type);
                if (!isTextarea && !isTextInput) return;
                if (isTextarea && e.shiftKey) return;
                e.preventDefault();
                target.blur();
              }}
            >
              {/* Card 1: Invoice Details */}
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h3>Invoice details</h3>
                </div>

                <div className={styles.fieldGroup}>
                  <span className={styles.fieldLabel}>Business logo</span>
                  <div className={styles.logoRow}>
                    <span className={styles.logoThumb}>
                      {logoUrl ? <img src={logoUrl} alt="Your logo" /> : "Logo"}
                    </span>
                    <button type="button" className={styles.logoButton} onClick={() => logoInputRef.current?.click()}>
                      {logoUrl ? "Change logo" : "Upload logo"}
                    </button>
                    {logoUrl ? (
                      <button type="button" className={styles.logoButton} onClick={() => setLogoUrl("")}>
                        Remove
                      </button>
                    ) : null}
                    <span className={styles.logoHint}>PNG, JPG or WebP, up to 5 MB</span>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      hidden
                      aria-label="Upload business logo"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (!file) return;
                        readLogoFile(file)
                          .then(setLogoUrl)
                          .catch((error) => showToast(error instanceof Error ? error.message : "Could not read that picture.", { type: "error" }));
                      }}
                    />
                  </div>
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
                        options={clientOptions.map((c) => ({
                          value: c.id,
                          label: c.name,
                          description: c.email || undefined,
                          avatar: c.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join(""),
                        }))}
                        open={openCustomSelect === "client"}
                        onToggle={() => setOpenCustomSelect((curr) => (curr === "client" ? null : "client"))}
                        onClose={() => setOpenCustomSelect(null)}
                        onBlur={() => hideError("clientId")}
                        onSelect={(val) => {
                          const chosen = clientOptions.find((c) => c.id === val);
                          setSelectedClientId(val);
                          setClientEmail(chosen?.email ?? "");
                          // Always re-check, so an earlier "select a client" error clears.
                          setValue("clientId", val, {
                            shouldValidate: true,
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
                      setNewClientName("");
                      setNewClientEmail("");
                      setNewClientAddress("");
                      setNewClientPhone("");
                      setNewClientCountry("");
                      setNewClientPhoneCountry("");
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
                    <div
                      className={`${styles.textInput} ${styles.numberField} ${shouldShowFormError("invoiceNumber") || showNumberFormat || invoiceNumberDuplicate ? styles.inputError : ""}`}
                    >
                      <input
                        id="inv-num"
                        type="text"
                        inputMode="text"
                        placeholder={`e.g. ${INVOICE_NUMBER_EXAMPLE}`}
                        aria-invalid={showNumberFormat || invoiceNumberDuplicate}
                        autoComplete="off"
                        maxLength={20}
                        className={styles.numberInput}
                        value={invoiceNumber}
                        onChange={(e) => {
                          const sanitized = e.target.value.replace(/#/g, "-").replace(/[^a-zA-Z0-9-]/g, "").toUpperCase().slice(0, 20);
                          setInvoiceNumber(sanitized);
                          setInvoiceNumberDuplicate(false);
                          setInvoiceNumberEdited(true);
                          showError("invoiceNumber");
                          setValue("invoiceNumber", sanitized, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                          checkNumberTaken(sanitized.trim());
                        }}
                        onBlur={() => {
                          setNumberBlurred(true);
                          hideError("invoiceNumber");
                          const trimmed = invoiceNumber.trim();
                          setInvoiceNumber(trimmed);
                          setValue("invoiceNumber", trimmed, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                          trigger("invoiceNumber");
                          checkNumberTaken(trimmed, true);
                        }}
                      />
                    </div>
                    {showNumberFormat ? (
                      <span className={styles.fieldError} role="alert">{numberFormatProblem}</span>
                    ) : invoiceNumberDuplicate ? (
                      <span className={styles.fieldError} role="alert">This invoice number is already used.</span>
                    ) : shouldShowFormError("invoiceNumber") ? (
                      <span className={styles.fieldError} role="alert">{errors.invoiceNumber?.message}</span>
                    ) : null}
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
                      triggerClassName={`${styles.datePickerTrigger} ${!invoiceId && !issueDateEdited ? styles.demoValue : ""} ${shouldShowFormError("issueDate") ? styles.inputError : ""}`}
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
                      quickDays={[7, 14, 30]}
                      onChange={(val) => {
                        setDueDate(val);
                        setDueDateEdited(true);
                        setValue("dueDate", val, { shouldValidate: isSubmitted || touchedFields.dueDate, shouldDirty: true, shouldTouch: true });
                        if (isSubmitted || touchedFields.dueDate) trigger("dueDate");
                      }}
                      triggerClassName={`${styles.datePickerTrigger} ${!invoiceId && !dueDateEdited ? styles.demoValue : ""} ${shouldShowFormError("dueDate") ? styles.inputError : ""}`}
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
                    <span>QTY</span>
                    <span>RATE</span>
                    <span>AMOUNT</span>
                    <span></span>
                  </div>

                  {items.map((item, itemIndex) => {
                    const q = item.quantity > 0 ? item.quantity : 1;
                    const rowTotal = item.rate > 0 ? q * item.rate : 0;
                    const sample = SAMPLE_ROWS[itemIndex % SAMPLE_ROWS.length];
                    const defaultDescPlaceholder = sample.description;
                    const defaultQtyPlaceholder = String(sample.quantity);
                    const defaultRatePlaceholder = sample.rate.toFixed(2);
                    const defaultAmountDisplay = `${selectedCurrencySymbol}${(sample.quantity * sample.rate).toFixed(2)}`;
                    const isRowEmpty = !item.description && !item.quantity && !item.rate;
                    // Shown once the user has filled in part of the row and left it, or tried to save.
                    const rowErrors = itemsSubmitted && !dismissed["row:" + item.id] ? itemValidation[itemIndex] ?? {} : {};
                    const rowMessages = [rowErrors.description, rowErrors.quantity, rowErrors.rate].filter(
                      (message): message is string => Boolean(message),
                    );

                    return (
                      <div key={item.id} className={styles.itemBlock}>
                        <div
                          className={styles.itemRow}
                          onBlur={(event) => {
                            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) { handleItemBlur(item.id); hideError("row:" + item.id); }
                          }}
                        >
                          <input
                            type="text"
                            aria-label="Item name"
                            aria-invalid={Boolean(rowErrors.description)}
                            placeholder={defaultDescPlaceholder}
                            maxLength={100}
                            className={`${styles.textInput} ${rowErrors.description ? styles.inputError : ""}`}
                            value={item.description}
                            onChange={(e) =>
                              handleUpdateItem(item.id, "description", e.target.value.slice(0, 100))
                            }
                          />
                          <input
                            type="number"
                            aria-label="Quantity"
                            aria-invalid={Boolean(rowErrors.quantity)}
                            onKeyDown={blockInvalidNumberKeys}
                            max={MAX_QUANTITY}
                            min="1"
                            step="any"
                            style={{ textAlign: "center" }}
                            placeholder={rowErrors.quantity ? "" : defaultQtyPlaceholder}
                            className={`${styles.textInput} ${styles.qtyInput} ${rowErrors.quantity ? styles.inputError : ""}`}
                            value={item.quantity === 0 ? "" : item.quantity}
                            onChange={(e) => {
                              if (!isTwoDecimalInput(e.target.value)) return;
                              handleUpdateItem(
                                item.id,
                                "quantity",
                                e.target.value === "" ? 0 : Math.max(1, Number(e.target.value) || 0)
                              );
                            }}
                          />
                          <div className={`${styles.rateInputWrap} ${rowErrors.rate ? styles.inputError : ""}`}>
                            <span className={`${styles.rateSymbol}${item.rate > 0 ? ` ${styles.rateSymbolActive}` : ""}`}>{selectedCurrencySymbol}</span>
                            <input
                              type="number"
                              aria-label="Rate"
                              aria-invalid={Boolean(rowErrors.rate)}
                              onKeyDown={blockInvalidNumberKeys}
                              max={MAX_AMOUNT}
                              min="0"
                              step="any"
                              style={{
                                width: `${Math.min(10, Math.max(6, (item.rate > 0 ? item.rate.toFixed(2) : defaultRatePlaceholder).length))}ch`,
                              }}
                              placeholder={rowErrors.rate ? "" : defaultRatePlaceholder}
                              className={styles.rateInput}
                              value={item.rate === 0 ? "" : item.rate}
                              onChange={(e) => {
                                if (!isTwoDecimalInput(e.target.value)) return;
                                handleUpdateItem(
                                  item.id,
                                  "rate",
                                  e.target.value === "" ? 0 : Math.max(0, Number(e.target.value) || 0)
                                );
                              }}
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
                        {rowMessages.length ? (
                          <ul className={styles.rowErrors} role="alert">
                            {rowMessages.map((message) => (
                              <li key={message} className={styles.rowError}>
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                                  <circle cx="12" cy="12" r="10" />
                                  <line x1="12" y1="7.5" x2="12" y2="13" />
                                  <line x1="12" y1="16.5" x2="12" y2="16.6" />
                                </svg>
                                {message}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {itemIndex < items.length - 1 ? (
                          showSubdesc[item.id] ? (
                            <input
                              type="text"
                              placeholder="e.g. Includes two rounds of revisions"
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
                              + Add item description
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
                {/* Discount & Tax Dropdowns */}
                <div className={styles.summaryRow}>
                  <div className={styles.fieldGroup}>
                    <label id="discount-value-select-label" htmlFor="discount-value-select" className={styles.fieldLabel}>Discount</label>
                    <div className={styles.selectWrap}>
                      <CustomSelect
                        id="discount-value-select"
                        ariaLabel="Discount"
                        ariaLabelledBy="discount-value-select-label"
                        value={discountType === "FIXED" ? "FIXED" : discountIsCustom ? "CUSTOM" : String(discountPercent)}
                        isPlaceholder={!invoiceId && !discountOptionEdited}
                        options={[
                          { value: "0", label: "0%" },
                          { value: "5", label: "5%" },
                          { value: "10", label: "10%" },
                          { value: "15", label: "15%" },
                          { value: "20", label: "20%" },
                          { value: "CUSTOM", label: "Custom %" },
                          { value: "FIXED", label: "Fixed amount" },
                        ]}
                        open={openCustomSelect === "discount"}
                        onToggle={() => setOpenCustomSelect((curr) => (curr === "discount" ? null : "discount"))}
                        onClose={() => setOpenCustomSelect(null)}
                        onSelect={(nextVal) => {
                          setDiscountOptionEdited(true);
                          if (nextVal === "FIXED") {
                            setDiscountType("FIXED");
                          } else if (nextVal === "CUSTOM") {
                            setDiscountType("PERCENTAGE");
                            setDiscountCustom(true);
                          } else {
                            setDiscountType("PERCENTAGE");
                            setDiscountCustom(false);
                            setDiscountPercent(Number(nextVal));
                          }
                        }}
                      />
                    </div>
                    {discountIsCustom && (
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="any"
                        className={`${styles.textInput} ${styles.discountInputField}`}
                        aria-label="Custom discount percent"
                        onKeyDown={blockInvalidNumberKeys}
                        placeholder="e.g. 7.5 (%)"
                        value={discountPercent === 0 ? "" : discountPercent}
                        onChange={(event) => {
                          if (!isTwoDecimalInput(event.target.value)) return;
                          setDiscountPercent(event.target.value === "" ? 0 : Math.min(100, Number(event.target.value) || 0));
                        }}
                      />
                    )}
                    {discountType === "FIXED" && (
                      <input
                        id="discount-fixed-input"
                        type="number"
                        min="0"
                        step="any"
                        className={`${styles.textInput} ${styles.discountInputField}`}
                        aria-label="Fixed discount amount"
                        aria-invalid={discountPercent > previewCalculation.subtotal}
                        onKeyDown={blockInvalidNumberKeys}
                        placeholder={`e.g. ${selectedCurrencySymbol}50.00`}
                        value={discountPercent === 0 ? "" : discountPercent}
                        onChange={(event) => {
                          if (!isTwoDecimalInput(event.target.value)) return;
                          setDiscountPercent(event.target.value === "" ? 0 : Math.min(MAX_AMOUNT, Math.max(0, Number(event.target.value) || 0)));
                    
                        }}
                      />
                    )}
                    {discountType === "FIXED" && discountPercent > previewCalculation.subtotal ? (
                      <span className={styles.fieldErrorMessage} role="alert">Discount cannot be more than the subtotal.</span>
                    ) : null}
                  </div>

                  <div className={styles.fieldGroup}>
                    <label id="tax-select-label" htmlFor="tax-select" className={styles.fieldLabel}>Tax</label>
                    <div className={styles.selectWrap}>
                      <CustomSelect
                        id="tax-select"
                        ariaLabel="Tax"
                        ariaLabelledBy="tax-select-label"
                        value={taxIsCustom ? "CUSTOM" : String(taxPercent)}
                        isPlaceholder={!invoiceId && !taxOptionEdited}
                        options={[
                          { value: "0", label: "No tax (0%)" },
                          { value: "5", label: "VAT (5%)" },
                          { value: "10", label: "Sales Tax (10%)" },
                          { value: "18", label: "GST (18%)" },
                          { value: "CUSTOM", label: "Custom %" },
                        ]}
                        open={openCustomSelect === "tax"}
                        onToggle={() => setOpenCustomSelect((curr) => (curr === "tax" ? null : "tax"))}
                        onClose={() => setOpenCustomSelect(null)}
                        onSelect={(nextVal) => {
                          setTaxOptionEdited(true);
                          if (nextVal === "CUSTOM") {
                            setTaxCustom(true);
                          } else {
                            setTaxCustom(false);
                            setTaxPercent(Number(nextVal));
                          }
                        }}
                      />
                    </div>
                    {taxIsCustom && (
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="any"
                        className={`${styles.textInput} ${styles.discountInputField}`}
                        aria-label="Custom tax percent"
                        onKeyDown={blockInvalidNumberKeys}
                        placeholder="e.g. 7.5 (%)"
                        value={taxPercent === 0 ? "" : taxPercent}
                        onChange={(event) => {
                          if (!isTwoDecimalInput(event.target.value)) return;
                          setTaxPercent(event.target.value === "" ? 0 : Math.min(100, Number(event.target.value) || 0));
                        }}
                      />
                    )}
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
                    <label id="payment-terms-select-label" htmlFor="payment-terms-select" className={styles.fieldLabel}>Payment terms</label>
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
                    
                        }}
                      />
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label id="payment-method-select-label" htmlFor="payment-method-select" className={styles.fieldLabel}>Payment method</label>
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
                    
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className={styles.fieldGroup} style={{ marginTop: 14 }}>
                  <label htmlFor="brand-tagline-input" className={styles.fieldLabel}>Brand tagline</label>
                  <input
                    id="brand-tagline-input"
                    type="text"
                    maxLength={255}
                    placeholder="e.g. Design with purpose."
                    aria-invalid={Boolean(taglineProblem)}
                    className={`${styles.textInput} ${!invoiceId && !brandTaglineEdited ? styles.demoValue : ""} ${taglineProblem ? styles.inputError : ""}`}
                    value={brandTagline}
                    onChange={(e) => {
                      setBrandTagline(e.target.value.slice(0, 255));
                      setBrandTaglineEdited(true);
                    }}
                  />
                  <span style={{ display: "block", marginTop: 4, textAlign: "right", fontSize: 11, opacity: 0.55 }}>{!invoiceId && !brandTaglineEdited ? 0 : brandTagline.length}/255</span>
                  {taglineProblem ? <span className={styles.fieldErrorMessage} role="alert">{taglineProblem}</span> : null}
                </div>

                <div className={styles.fieldGroup}>
                  <label htmlFor="notes-textarea" className={styles.fieldLabel}>Notes</label>
                  <textarea
                    id="notes-textarea"
                    ref={noteTextareaRef}
                    rows={1}
                    maxLength={MAX_NOTES_LENGTH}
                    placeholder="e.g. Thank you for your business! Payment is due within 14 days."
                    aria-invalid={Boolean(noteProblem)}
                    className={`${styles.textareaInput} ${noteProblem ? styles.inputError : ""}`}
                    value={noteToClient}
                    onChange={(e) => {
                      const next = limitNoteWords(e.target.value.slice(0, MAX_NOTES_LENGTH).replace(/\n{3,}/g, "\n\n"));
                      setNoteToClient(next);
                    }}
                  />
                  <span style={{ display: "block", marginTop: 4, textAlign: "right", fontSize: 11, opacity: 0.55 }}>{countNoteWords(noteToClient)}/{MAX_NOTE_WORDS} words</span>
                  {noteProblem ? <span className={styles.fieldErrorMessage} role="alert">{noteProblem}</span> : null}
                </div>
              </section>
            </div>

            {/* Right Preview & Customization Column */}
            <div className={styles.previewColumn}>
              {/* The template itself sits here (no card around it) so input changes are visible live. */}
              <div className={styles.previewBare}>
                {livePreviewContent}
                {!isReadOnly ? (
                  <button
                    type="button"
                    className={styles.previewHoverOverlay}
                    aria-label="Change template"
                    onClick={() => router.push("/my-templates")}
                  >
                    <span className={styles.previewHoverPill}>
                      <span>Change template</span>
                      <span aria-hidden="true">&#8250;</span>
                    </span>
                  </button>
                ) : null}
              </div>
              <div className={styles.previewColumnSpacer}>
              {/* Payment QR: shown on the PDF of an invoice that can be paid online */}
              <section className={`${styles.card} ${styles.qrCard}`}>
                <div className={styles.qrTile} aria-hidden="true">
                  <svg
                    viewBox={`0 0 ${SAMPLE_QR.size + 2} ${SAMPLE_QR.size + 2}`}
                    width="72"
                    height="72"
                    shapeRendering="crispEdges"
                    fill="currentColor"
                  >
                    <path d={SAMPLE_QR.path} transform="translate(1 1)" />
                  </svg>
                </div>
                <div className={styles.qrCopy}>
                  <div className={styles.qrTitleRow}>
                    <h3>Payment QR code</h3>
                    <span
                      className={`${styles.qrBadge} ${
                        invoiceId && ["SENT", "VIEWED", "OVERDUE"].includes(invoiceStatus) ? styles.qrBadgeOn : ""
                      }`}
                    >
                      {invoiceId && ["SENT", "VIEWED", "OVERDUE"].includes(invoiceStatus) ? "Active" : "After sending"}
                    </span>
                  </div>
                  <p>
                    Once the invoice is sent, a Pay Now button and a QR code are added at the bottom of the PDF.
                    Clients scan it to pay online.
                  </p>
                  <div className={styles.qrHint} aria-hidden="true">
                    <span className={styles.qrHintPill}>Pay Now</span>
                    <span className={styles.qrHintText}>or scan to pay</span>
                  </div>
                </div>
              </section>
              {/* Customize: font, layout and colours in one box */}
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <h3>Customize invoice</h3>
                  <span className={styles.currencyIndicator}>Font and colour</span>
                </div>

                <div className={styles.customizeRow}>
                  <div className={`${styles.fieldGroup} ${styles.fontSelect}`}>
                    <span className={styles.fieldLabel}>Font</span>
                    <div className={styles.selectWrap}>
                      <CustomSelect
                        id="typography-select"
                        ariaLabel="Select typography"
                        value={fontPreset}
                        options={[
                      { value: "studio", label: "Template default" },
                      { value: "minimal", label: "Poppins" },
                      { value: "bold", label: "Archivo Black" },
                      { value: "essential", label: "IBM Plex Sans" },
                      { value: "editorial", label: "Playfair Display" },
                      { value: "technical", label: "Space Grotesk" },
                      { value: "classic", label: "Cormorant Garamond" },
                      { value: "friendly", label: "Fraunces" },
                      ...SYSTEM_FONT_PRESETS.map((preset) => ({
                        value: preset.id,
                        label: preset.label,
                        fontFamily: preset.fonts.body,
                      })),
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
                  </div>
                </div>

                {!isFixedGalleryLayout(galleryParts.layout) && (
                <div className={styles.fieldGroup}>
                  <span className={styles.fieldLabel}>Colour</span>
                  <div className={styles.themeSwatches} role="group" aria-label="Invoice colour">
                    {GALLERY_THEMES.map((theme) => (
                      <button
                        key={theme.slug}
                        type="button"
                        title={theme.name}
                        aria-label={theme.name}
                        aria-pressed={galleryParts.theme === theme.slug}
                        className={`${styles.themeSwatch} ${galleryParts.theme === theme.slug ? styles.themeSwatchActive : ""}`}
                        style={{ background: theme.hex }}
                        onClick={() => setTemplateKey(`gallery-${galleryParts.layout}-${theme.slug}`)}
                      />
                    ))}
                  </div>
                </div>
                )}
              </section>
              </div>
            </div>
          </div>
          </fieldset>
          )}
        </div>
      </main>

      {sendModalOpen && sendChannel !== "link" ? (
        <SendInvoiceModal
          invoice={{
            id: invoiceId ?? "",
            invoiceNumber: invoiceNumber.trim() || "Draft",
            status: invoiceStatus,
            clientName: selectedClient.name,
            clientEmail: clientEmail.trim() || selectedClient.email,
            // A number already typed in the review panel wins over the saved client phone.
            clientPhone: whatsappNumber
              ? `${COUNTRIES.find((country) => country.iso2 === whatsappCountry)?.dialCode ?? ""}${whatsappNumber}`
              : selectedClient.phone,
          }}
          initialChannel={sendChannel}
          prepare={saveBeforeSend}
          senderName={workspaceInfo.name}
          amount={displayMoney(previewCalculation.remainingBalance)}
          dueDate={formatDate(dueDate)}
          brandTagline={brandTagline}
          accentColor={accentColor}
          onClose={() => setSendModalOpen(false)}
          onSent={() => setInvoiceStatus("SENT")}
        />
      ) : null}

      {sentInvoice ? (
        <InvoiceSentModal
          sent={sentInvoice}
          invoiceNumber={invoiceNumber.trim()}
          clientName={selectedClient.name}
          amount={displayMoney(previewCalculation.remainingBalance)}
          onClose={() => {
            setSentInvoice(null);
            // Start a fresh invoice instead of leaving the sent one open.
            window.location.assign("/create");
          }}
        />
      ) : null}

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
                <span aria-hidden="true">✕</span>
              </button>
            </div>

            <form onSubmit={handleCreateClient} noValidate style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Client / Company Name *</label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  placeholder="e.g. Acme Studio"
                  className={`${styles.textInput} ${clientErrors.name ? styles.inputError : ""}`}
                  value={newClientName}
                  onChange={(e) => {
                    setNewClientName(e.target.value.slice(0, 60));
                    if (clientErrors.name) setClientErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  aria-invalid={Boolean(clientErrors.name)}
                  autoComplete="organization"
                  onBlur={() => {
                    // An untouched field is only reported on submit.
                    if (!newClientName) return;
                    setClientErrors((prev) => ({ ...prev, name: clientNameProblem(newClientName.trim()) }));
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
                  placeholder="e.g. hello@acmestudio.example"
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
                  placeholder="e.g. 123 Market Street, San Francisco, CA 94103"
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
                  <PhoneCodeSelect
                    countries={COUNTRIES}
                    value={newClientPhoneCountry}
                    onSelect={(country) => {
                      setNewClientPhoneCountry(country.iso2);
                      setNewClientCountry(country.name);
                      if (clientErrors.phone) setClientErrors((prev) => ({ ...prev, phone: undefined }));
                    }}
                  />
                  <input
                    type="tel"
                    maxLength={15}
                    inputMode="tel"
                    placeholder="e.g. 2025550123"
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
                    aria-invalid={Boolean(clientErrors.phone)}
                    onBlur={() => {
                      if (!newClientPhone) return;
                      const problem = !newClientPhoneCountry
                        ? "Choose a country to add its calling code."
                        : newClientPhone.length < 6
                          ? "Phone number is too short."
                          : undefined;
                      setClientErrors((prev) => ({ ...prev, phone: problem }));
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
                    placeholder="e.g. United States"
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
      {templatePickerOpen ? (
        <TemplatePickerModal
          selectedId={templateKey}
          onSelect={setTemplateKey}
          onClose={() => setTemplatePickerOpen(false)}
        />
      ) : null}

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
              light
              autoDownload={autoDownloadPdf}
              getPayUrl={
                invoiceId && ["SENT", "VIEWED", "OVERDUE"].includes(invoiceStatus)
                  ? async () => `${(await getPublicLink(invoiceId)).publicUrl}?pay=1`
                  : undefined
              }
              taxLabel={taxLabel}
              workspaceInitials={workspaceInfo.initials}
              bankDetails={bankDetails}
              showShareActions={false}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
