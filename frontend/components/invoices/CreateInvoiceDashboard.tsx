"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./CreateInvoiceDashboard.module.css";
import { createClient, listClients, type BackendClient } from "../../lib/api/clients";
import {
  createInvoice,
  getInvoice,
  getNextInvoiceNumber,
  InvoiceApiError,
  updateInvoice,
  type InvoiceDetail,
  type InvoiceSummary,
} from "../../lib/api/invoices";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { invoiceSchema, type InvoiceFormValues } from "../../lib/validations/invoice";
import { getAccessToken, restoreAuthSession } from "../../lib/auth/auth-api";
import { fetchUserProfile } from "../../lib/api/settings";
import { getSettings } from "../../services/settings";
import { logoutAuthUser } from "../../lib/auth/auth-api";
import { formatWorkspaceDisplay, formatOwnerName } from "../../lib/utils/workspace";
import UserAvatar from "../auth/UserAvatar";
import NotificationBell from "../notifications/NotificationBell";
import BrandLogo from "../ui/BrandLogo";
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
import InvoiceDatePicker from "./InvoiceDatePicker";
import segmentStyles from "./SegmentedDateInput.module.css";

interface ClientOption {
  id: string;
  name: string;
  email: string;
  address: string;
  phone?: string;
  company?: string;
  initials: string;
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

const CURRENCY_OPTIONS = [
  { code: "USD", label: "USD ($)", symbol: "$" },
  { code: "PKR", label: "PKR (₨)", symbol: "₨" },
  { code: "EUR", label: "EUR (€)", symbol: "€" },
  { code: "GBP", label: "GBP (£)", symbol: "£" },
  { code: "INR", label: "INR (₹)", symbol: "₹" },
  { code: "CAD", label: "CAD ($)", symbol: "CA$" },
  { code: "AUD", label: "AUD ($)", symbol: "AU$" },
  { code: "AED", label: "AED (AED)", symbol: "AED " },
  { code: "SAR", label: "SAR (SAR)", symbol: "SAR " },
  { code: "JPY", label: "JPY (¥)", symbol: "¥" },
  { code: "CNY", label: "CNY (¥)", symbol: "¥" },
  { code: "CHF", label: "CHF (CHF)", symbol: "CHF " },
  { code: "SGD", label: "SGD ($)", symbol: "SG$" },
  { code: "NZD", label: "NZD ($)", symbol: "NZ$" },
  { code: "BRL", label: "BRL (R$)", symbol: "R$" },
  { code: "ZAR", label: "ZAR (R)", symbol: "R " },
];

function getCurrencySymbol(currCode: string): string {
  const found = CURRENCY_OPTIONS.find((c) => c.code === currCode);
  return found ? found.symbol : currCode + " ";
}

const COUNTRIES = [
  "Afghanistan", "Albania", "Algeria", "Andorra", "Angola", "Antigua and Barbuda", "Argentina", "Armenia", "Australia", "Austria",
  "Azerbaijan", "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize", "Benin", "Bhutan",
  "Bolivia", "Bosnia and Herzegovina", "Botswana", "Brazil", "Brunei", "Bulgaria", "Burkina Faso", "Burundi", "Cabo Verde", "Cambodia",
  "Cameroon", "Canada", "Central African Republic", "Chad", "Chile", "China", "Colombia", "Comoros", "Congo", "Costa Rica",
  "Croatia", "Cuba", "Cyprus", "Czech Republic", "Denmark", "Djibouti", "Dominica", "Dominican Republic", "Ecuador", "Egypt",
  "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia", "Eswatini", "Ethiopia", "Fiji", "Finland", "France", "Gabon",
  "Gambia", "Georgia", "Germany", "Ghana", "Greece", "Grenada", "Guatemala", "Guinea", "Guyana", "Haiti",
  "Honduras", "Hungary", "Iceland", "India", "Indonesia", "Iran", "Iraq", "Ireland", "Israel", "Italy",
  "Jamaica", "Japan", "Jordan", "Kazakhstan", "Kenya", "Kuwait", "Kyrgyzstan", "Laos", "Latvia", "Lebanon",
  "Lesotho", "Liberia", "Libya", "Liechtenstein", "Lithuania", "Luxembourg", "Madagascar", "Malawi", "Malaysia", "Maldives",
  "Mali", "Malta", "Mauritania", "Mauritius", "Mexico", "Moldova", "Monaco", "Mongolia", "Montenegro", "Morocco",
  "Mozambique", "Myanmar", "Namibia", "Nepal", "Netherlands", "New Zealand", "Nicaragua", "Niger", "Nigeria", "North Korea",
  "North Macedonia", "Norway", "Oman", "Pakistan", "Palestine", "Panama", "Papua New Guinea", "Paraguay", "Peru", "Philippines",
  "Poland", "Portugal", "Qatar", "Romania", "Russia", "Rwanda", "Saudi Arabia", "Senegal", "Serbia", "Seychelles",
  "Sierra Leone", "Singapore", "Slovakia", "Slovenia", "Somalia", "South Africa", "South Korea", "Spain", "Sri Lanka", "Sudan",
  "Sweden", "Switzerland", "Syria", "Taiwan", "Tajikistan", "Tanzania", "Thailand", "Togo", "Trinidad and Tobago", "Tunisia",
  "Turkey", "Turkmenistan", "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom", "United States", "Uruguay", "Uzbekistan", "Vatican City",
  "Venezuela", "Vietnam", "Yemen", "Zambia", "Zimbabwe"
];

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

const ACCENT_COLORS = [
  { label: "White", value: "#FFFFFF", bg: "#FFFFFF", border: "#D4D4D8" },
  { label: "Soft Mint", value: "#D8F5E5", bg: "#D8F5E5", border: "#B5EDCD" },
  { label: "Soft Blue", value: "#D5E4F8", bg: "#D5E4F8", border: "#B9D4F5" },
  { label: "Soft Cream", value: "#F7F2E9", bg: "#F7F2E9", border: "#EADFCB" },
  { label: "Soft Lavender", value: "#EBD8F8", bg: "#EBD8F8", border: "#DDC0F5" },
];

export default function CreateInvoiceDashboard() {
  const router = useRouter();

  // Workspace & User
  const [workspaceName, setWorkspaceName] = useState("");
  const [userName, setUserName] = useState("");
  const [userPhotoURL, setUserPhotoURL] = useState<string>();
  const [userRole, setUserRole] = useState("");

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
    formState: { errors, isValid },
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

  const [clientOptions, setClientOptions] = useState<ClientOption[]>([]);
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [invoiceSource, setInvoiceSource] = useState<InvoiceSource | null>(null);
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceDetail["status"]>("DRAFT");
  const [isHydrating, setIsHydrating] = useState(true);
  const [invoiceLoadFailed, setInvoiceLoadFailed] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [invoiceNumber, setInvoiceNumber] = useState<string>("");
  const [issueDate, setIssueDate] = useState<string>(todayIso);
  const [dueDate, setDueDate] = useState<string>(initialDueIso);
  const colorInputRef = useRef<HTMLInputElement>(null);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [discountType, setDiscountType] = useState<"PERCENTAGE" | "FIXED">("PERCENTAGE");
  const [taxPercent, setTaxPercent] = useState<number>(0);
  const [shippingAmount, setShippingAmount] = useState<number>(0);
  const [depositPaid, setDepositPaid] = useState<number>(0);
  const [bankDetails, setBankDetails] = useState<Record<string, string> | undefined>();
  const [currency, setCurrency] = useState<string>("USD");
  const [paymentTerms, setPaymentTerms] = useState<string>("Net 14 days");
  const [paymentMethod, setPaymentMethod] = useState<string>("Bank transfer");
  const [noteToClient, setNoteToClient] = useState<string>("");

  const handleQuickDueDate = (days: number) => {
    const base = issueDate ? new Date(issueDate) : new Date();
    base.setDate(base.getDate() + days);
    const newDueDate = base.toISOString().split("T")[0];
    setDueDate(newDueDate);
    setValue("dueDate", newDueDate, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
    trigger("dueDate");
  };

  const isQuickDueActive = (days: number): boolean => {
    if (!issueDate || !dueDate) return false;
    const base = new Date(issueDate);
    base.setDate(base.getDate() + days);
    return base.toISOString().split("T")[0] === dueDate;
  };

  // New Client Modal State
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const [newClientEmail, setNewClientEmail] = useState("");
  const [newClientAddress, setNewClientAddress] = useState("");
  const [newClientPhone, setNewClientPhone] = useState("");
  const [newClientCountry, setNewClientCountry] = useState("");
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false);
  const countryContainerRef = useRef<HTMLDivElement>(null);
  const [clientErrors, setClientErrors] = useState<{ name?: string; email?: string; phone?: string }>({});
  const [clientCreationError, setClientCreationError] = useState("");
  const [isCreatingClient, setIsCreatingClient] = useState(false);

  const filteredCountries = useMemo(() => {
    const q = newClientCountry.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter((c) => c.toLowerCase().includes(q));
  }, [newClientCountry]);

  // Sub-description visibility per item
  const [showSubdesc, setShowSubdesc] = useState<Record<string, boolean>>({});

  // Customization State - Default to the Studio preset matching the Figma screenshot.
  const [accentColor, setAccentColor] = useState<string>("#F7F2E9");
  const [fontPreset, setFontPreset] = useState<string>("studio");
  const [templateKey, setTemplateKey] = useState<string>("classic");
  const [brandTagline, setBrandTagline] = useState("");
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>("");
  const [previewModalOpen, setPreviewModalOpen] = useState<boolean>(false);
  const [autoDownloadPdf, setAutoDownloadPdf] = useState<boolean>(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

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

  // Load clients and query params on mount
  useEffect(() => {
    let active = true;
    async function loadData() {
      const params = new URLSearchParams(window.location.search);
      const requestedId = params.get("id");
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
        setBrandTagline(workspaceSettings.brandTagline ?? "");
        if (workspaceSettings.defaultCurrency) {
          const code = workspaceSettings.defaultCurrency.split(" ")[0].trim();
          if (code) setCurrency(code);
        }
        if (workspaceSettings.defaultTaxRate !== null && workspaceSettings.defaultTaxRate !== undefined) {
          const rate = Number(workspaceSettings.defaultTaxRate);
          setTaxPercent(rate <= 1 && rate > 0 ? rate * 100 : rate);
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
        const requestedClientId = params.get("clientId");
        const preselected = requestedClientId
          ? clients.value.find((client) => client.id === requestedClientId)
          : undefined;
        if (preselected) {
          setSelectedClientId(preselected.id);
          setValue("clientId", preselected.id, { shouldValidate: true });
        }
      }

      if (!requestedId) {
        if (nextNumber.status === "fulfilled" && nextNumber.value) {
          setInvoiceNumber(nextNumber.value);
          setValue("invoiceNumber", nextNumber.value, { shouldValidate: true });
        } else if (workspaceSettings?.invoicePrefix) {
          const prefix = workspaceSettings.invoicePrefix.replace(/[^a-zA-Z0-9-]/g, "").replace(/-+$/, "") || "INV";
          const number = `${prefix}-${new Date().getUTCFullYear()}-000001`;
          setInvoiceNumber(number);
          setValue("invoiceNumber", number, { shouldValidate: true });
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
          setInvoiceId(detail.id);
          setInvoiceSource(source);
          setInvoiceStatus(detail.status ?? "DRAFT");
          const client = {
            id: detail.clientId ?? `local-client-${detail.id}`,
            name: detail.clientName,
            email: detail.clientEmail ?? "",
            address: detail.clientAddress ?? "",
            phone: detail.clientPhone ?? "",
            company: detail.clientCompany ?? "",
            initials: detail.clientName.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase(),
          };
          setClientOptions((current) => current.some((option) => option.id === client.id) ? current : [client, ...current]);
          setSelectedClientId(client.id);
          const issue = dateInputValue(detail.issuedAt, todayIso);
          const due = dateInputValue(detail.dueAt, initialDueIso);
          setInvoiceNumber(detail.invoiceNumber);
          setIssueDate(issue);
          setDueDate(due);
          setCurrency(detail.currency || "USD");
          setDiscountType(detail.globalDiscountType === "FIXED" ? "FIXED" : "PERCENTAGE");
          setDiscountPercent(Number(detail.globalDiscountValue ?? 0));
          setTaxPercent(Number(detail.taxRate ?? 0) * 100);
          setShippingAmount(Number(detail.shippingAmount ?? 0));
          setDepositPaid(Number(detail.depositPaid ?? 0));
          setBankDetails(detail.bankDetails ?? undefined);
          const paymentParts = (detail.paymentTerms ?? "").split(" · ");
          setPaymentTerms(paymentParts[0] || "");
          if (paymentParts[1]) setPaymentMethod(paymentParts[1]);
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
        }
      }

      const templatePreset = presetForTemplate(params.get("template"));
      if (templatePreset) {
        setFontPreset(templatePreset);
        setAccentColor(getInvoiceFontPreset(templatePreset).accent);
        const queryTemplate = params.get("template");
        if (["classic", "minimal", "bold", "studio", "essential", "executive"].includes(queryTemplate ?? "")) {
          setTemplateKey(queryTemplate!);
        }
      }
      if (invoiceLoaded && (params.get("preview") === "1" || params.get("download") === "1" || params.get("whatsapp") === "1")) {
        setPreviewModalOpen(true);
      }
      if (invoiceLoaded && (params.get("download") === "1" || params.get("whatsapp") === "1")) setAutoDownloadPdf(true);
      if (invoiceLoaded && params.get("whatsapp") === "1") {
        const pdfMessage = encodeURIComponent("Hello, please find attached invoice in PDF format. Thank you!");
        window.setTimeout(() => window.open(`https://wa.me/?text=${pdfMessage}`, "_blank"), 1200);
      }
      setIsHydrating(false);
      trigger();
    }
    loadData();
    return () => {
      active = false;
    };
  }, [initialDueIso, reset, router, setValue, todayIso, trigger]);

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
      quantity: 1,
      rate: 0,
    },
  ]);

  async function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    const errors: { name?: string; email?: string; phone?: string } = {};

    const trimmedName = newClientName.trim();
    if (!trimmedName) {
      errors.name = "Client / Company Name is required.";
    }

    const trimmedEmail = newClientEmail.trim().toLowerCase();
    if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = "Please enter a valid email address";
    }
    const trimmedPhone = newClientPhone.trim();
    if (trimmedPhone && !/^\+[1-9]\d{1,14}$/.test(trimmedPhone)) {
      errors.phone = "Use international format, for example +14155552671.";
    }

    if (Object.keys(errors).length > 0) {
      setClientErrors(errors);
      return;
    }

    setClientErrors({});
    setIsCreatingClient(true);
    try {
      const initials =
        trimmedName
          .split(" ")
          .map((n) => n[0])
          .slice(0, 2)
          .join("")
          .toUpperCase() || "";

      let createdId = makeLocalId();
      const formattedAddress = [newClientAddress.trim(), newClientCountry.trim()].filter(Boolean).join(", ");
      const token = getAccessToken();
      if (token) {
        try {
          const bc = await createClient({
            name: trimmedName,
            email: trimmedEmail || undefined,
            phone: newClientPhone.trim() || undefined,
            address: formattedAddress,
          });
          createdId = bc.id;
        } catch (err) {
          setClientCreationError(err instanceof Error ? err.message : "Could not create client on the server.");
          return;
        }
      }

      const newC: ClientOption = {
        id: createdId,
        name: trimmedName,
        email: trimmedEmail,
        address: formattedAddress,
        phone: newClientPhone.trim(),
        initials,
      };

      setClientOptions((prev) => [newC, ...prev]);
      setSelectedClientId(newC.id);
      setValue("clientId", newC.id, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
      setIsNewClientOpen(false);
      setNewClientName("");
      setNewClientEmail("");
      setNewClientAddress("");
      setNewClientPhone("");
      setNewClientCountry("");
      setClientErrors({});
      setClientCreationError("");
    } finally {
      setIsCreatingClient(false);
    }
  }

  function toggleSubdesc(id: string) {
    setShowSubdesc((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  const selectedClient = useMemo(
    () => clientOptions.find((c) => c.id === selectedClientId) ?? EMPTY_CLIENT,
    [clientOptions, selectedClientId]
  );

  const invoiceThemeSelection = useMemo(
    () => ({ template: templateKey, fontPreset, accentColor }),
    [templateKey, fontPreset, accentColor],
  );
  const miniPreviewThemeStyle = useMemo(
    () => invoiceThemeStyle(resolveInvoiceTheme(invoiceThemeSelection)),
    [invoiceThemeSelection],
  );

  const currencySymbol = useMemo(() => getCurrencySymbol(currency), [currency]);

  const validItems = useMemo(() => {
    const filled = items.filter(
      (it) => it.description.trim() !== "" || it.rate > 0
    );
    return filled.length > 0 ? filled : items.slice(0, 1);
  }, [items]);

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
        email: selectedClient.email,
        phone: selectedClient.phone,
        address: selectedClient.address,
      },
      items: validItems.map((item) => ({
        id: item.id,
        description: item.description.trim() || "Item",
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
      notes: noteToClient,
      paymentTerms: [paymentTerms, paymentMethod].filter(Boolean).join(" · "),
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

  const [deleteWarning, setDeleteWarning] = useState<string | null>(null);

  function handleRemoveItem(id: string) {
    if (items.length <= 1) {
      setDeleteWarning("At least one item is required");
      setTimeout(() => setDeleteWarning(null), 2000);
      return;
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  function handleUpdateItem(id: string, field: keyof ItemRow, value: string | number) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  }

  async function handleSaveDraft(values: InvoiceFormValues) {
    setFormError("");
    if (invoiceSource === "backend" && !getAccessToken()) {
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

    const invoiceNumberValue = values.invoiceNumber.trim();
    const token = getAccessToken();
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
          clientEmail: selectedClient.email || null,
          clientPhone: selectedClient.phone || null,
          clientAddress: selectedClient.address || null,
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
          notes: noteToClient,
          paymentTerms: [paymentTerms, paymentMethod].filter(Boolean).join(" · "),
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
        setFormError(error instanceof Error ? error.message : "Could not save invoice locally.");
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
        clientEmail: selectedClient.email || undefined,
        clientPhone: selectedClient.phone || undefined,
        clientAddress: selectedClient.address || undefined,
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
        paymentTerms: [paymentTerms, paymentMethod].filter(Boolean).join(" · ") || undefined,
        notes: noteToClient || undefined,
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
        if (error instanceof InvoiceApiError && error.status === 409) {
          setError("invoiceNumber", { type: "duplicate", message: error.message });
          setFormError("Please choose a different invoice number.");
        } else {
          setFormError(error instanceof Error ? error.message : "Failed to save invoice.");
        }
        setIsSaving(false);
        return;
      }
    }

    setIsSaved(true);
    window.setTimeout(() => {
      setIsSaved(false);
      router.push("/dashboard");
    }, 900);
    setIsSaving(false);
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
  const isReadOnly = Boolean(invoiceId && invoiceStatus !== "DRAFT");

  const workspaceInfo = useMemo(() => {
    return formatWorkspaceDisplay(workspaceName, userName);
  }, [workspaceName, userName]);

  return (
    <div className={`${styles.dashboard}${sidebarCollapsed ? ` ${styles.dashboardCollapsed}` : ""}`}>
      {/* Sidebar Navigation */}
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

          {/* Workspace Switcher */}
          <button className={styles.workspaceCard} type="button">
            <span className={styles.workspaceAvatar}>
              {workspaceInfo.initials}
            </span>
            <div className={styles.workspaceCopy}>
              <small>WORKSPACE</small>
              <strong title={workspaceInfo.name}>{workspaceInfo.name}</strong>
            </div>
          </button>

          {/* Navigation Items */}
          <div className={styles.navGroups}>
            <div className={styles.navGroup}>
              <div className={styles.navList}>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/dashboard" className={styles.navLink} title="Dashboard">
                  <img src="/figma/dashboard/nav-dashboard.svg" alt="" className={styles.navIcon} />
                  <span>Dashboard</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)}
                  href="/create"
                  className={`${styles.navLink} ${styles.navLinkActive}`}
                  title="Create Invoice"
                >
                  <img
                    src="/figma/dashboard/nav-create.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Create Invoice</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/clients" className={styles.navLink} title="Clients">
                  <img
                    src="/figma/dashboard/nav-clients.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Clients</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/templates" className={styles.navLink} title="Templates">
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
              <div className={styles.navList}>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/settings" className={styles.navLink} title="Settings">
                  <img
                    src="/figma/dashboard/nav-settings.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Settings</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/help" className={styles.navLink} title="Help &amp; Support">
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

          {/* Quick Start Guide Card */}
          <div className={styles.quickGuideCard}>
            <img
              src="/figma/dashboard/quick-start.svg"
              alt=""
              className={styles.quickGuideIcon}
            />
            <h4>Quick start guide</h4>
            <p>Learn how to send your first invoice in a few minutes</p>
            <button type="button" className={styles.quickGuideBtn} onClick={() => router.push("/dashboard")}>
              <span>Open guide</span>
              <img className={styles.quickGuideBtnArrow} src="/figma/dashboard/arrow-right.svg" alt="" />
            </button>
          </div>
        </div>

        <div className={styles.sidebarBottom}>
          {/* User Profile */}
          <div className={styles.profileRow}>
            <UserAvatar name={userName} photoURL={userPhotoURL} className={styles.profileAvatar} />
            <div className={styles.profileCopy}>
              <strong title={userName}>{formatOwnerName(userName)}</strong>
              <small>{userRole || "Owner"}</small>
            </div>
            <button
              className={styles.profileLogoutBtn}
              type="button"
              aria-label="Logout"
              title="Logout"
              onClick={async () => {
                await logoutAuthUser();
                router.replace("/login");
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className={styles.main}>
        {/* Topbar */}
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
              <h1>{invoiceId ? invoiceStatus === "DRAFT" ? "Edit Draft Invoice" : "View Invoice" : "Create Invoice"}</h1>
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
                onClick={handleSubmit(handleSaveDraft)}
                disabled={isSaving || isHydrating || invoiceLoadFailed || !isValid || isReadOnly}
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
                onClick={() => setPreviewModalOpen(true)}
                disabled={isHydrating || invoiceLoadFailed}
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
          {isReadOnly && (
            <p role="status" className={styles.typeSubtext}>
              This invoice is {invoiceStatus.toLowerCase()} and can be viewed or downloaded, but only drafts can be edited.
            </p>
          )}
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
                  <label htmlFor="client-select" className={styles.fieldLabel}>Bill to</label>
                  <div className={styles.clientSelectRow}>
                    <div className={styles.selectWrap}>
                      <select
                        id="client-select"
                        className={`${styles.selectInput} ${errors.clientId ? styles.inputError : ""}`}
                        value={selectedClientId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSelectedClientId(val);
                          setValue("clientId", val, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                        }}
                        onBlur={() => trigger("clientId")}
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
                    onClick={() => {
                      setClientCreationError("");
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
                  {errors.clientId && (
                    <span className={styles.fieldError}>{errors.clientId.message}</span>
                  )}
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
                      placeholder="Invoice number"
                      autoComplete="off"
                      maxLength={20}
                      className={`${styles.textInput} ${errors.invoiceNumber ? styles.inputError : ""}`}
                      value={invoiceNumber}
                      onChange={(e) => {
                        const sanitized = e.target.value.replace(/#/g, "-").slice(0, 20);
                        setInvoiceNumber(sanitized);
                        setValue("invoiceNumber", sanitized, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                      }}
                      onBlur={() => {
                        const trimmed = invoiceNumber.trim();
                        setInvoiceNumber(trimmed);
                        setValue("invoiceNumber", trimmed, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                        trigger("invoiceNumber");
                      }}
                    />
                    {errors.invoiceNumber && (
                      <span className={styles.fieldError}>{errors.invoiceNumber.message}</span>
                    )}
                  </div>

                  <div className={styles.fieldGroup}>
                    <InvoiceDatePicker
                      id="issue-date"
                      label="Issue date"
                      value={issueDate}
                      displayValue={issueDate ? formatDate(issueDate) : "Today"}
                      onChange={(val) => {
                        setIssueDate(val);
                        setValue("issueDate", val, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                        trigger(["issueDate", "dueDate"]);
                      }}
                      triggerClassName={styles.datePickerTrigger}
                      labelClassName={styles.fieldLabel}
                      displayClassName={styles.dateDisplayText}
                      placeholderClassName={styles.dateDisplayTextPlaceholder}
                      iconClassName={styles.calendarIconImg}
                    />
                    {errors.issueDate && (
                      <span className={styles.fieldError}>{errors.issueDate.message}</span>
                    )}
                  </div>

                  <div className={styles.fieldGroup}>
                    <InvoiceDatePicker
                      id="due-date"
                      label="Due date"
                      value={dueDate}
                      displayValue={dueDate ? formatDate(dueDate) : "Select date"}
                      minIso={issueDate || undefined}
                      onChange={(val) => {
                        setDueDate(val);
                        setValue("dueDate", val, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                        trigger("dueDate");
                      }}
                      triggerClassName={styles.datePickerTrigger}
                      labelClassName={styles.fieldLabel}
                      displayClassName={styles.dateDisplayText}
                      placeholderClassName={styles.dateDisplayTextPlaceholder}
                      iconClassName={styles.calendarIconImg}
                    />
                    <div className={styles.quickDueDates}>
                      <button
                        type="button"
                        className={`${styles.quickDueBtn} ${isQuickDueActive(7) ? styles.quickDueBtnActive : ""}`}
                        onClick={() => handleQuickDueDate(7)}
                      >
                        Net 7
                      </button>
                      <button
                        type="button"
                        className={`${styles.quickDueBtn} ${isQuickDueActive(15) ? styles.quickDueBtnActive : ""}`}
                        onClick={() => handleQuickDueDate(15)}
                      >
                        Net 15
                      </button>
                      <button
                        type="button"
                        className={`${styles.quickDueBtn} ${isQuickDueActive(30) ? styles.quickDueBtnActive : ""}`}
                        onClick={() => handleQuickDueDate(30)}
                      >
                        Net 30
                      </button>
                    </div>
                    {errors.dueDate && (
                      <span className={styles.fieldError}>{errors.dueDate.message}</span>
                    )}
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
                      {CURRENCY_OPTIONS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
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

                  {items.map((item) => {
                    const q = item.quantity > 0 ? item.quantity : 1;
                    const rowTotal = item.rate > 0 ? q * item.rate : 0;
                    const defaultDescPlaceholder = "Item Name";
                    const defaultQtyPlaceholder = "1";
                    const defaultRatePlaceholder = "0.00";
                    const defaultAmountDisplay = `${currencySymbol}0.00`;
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
                            <span className={styles.rateSymbol}>{currencySymbol}</span>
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
                            {isRowEmpty ? defaultAmountDisplay : `${currencySymbol}${rowTotal.toFixed(2)}`}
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
                        {showSubdesc[item.id] ? (
                          <input
                            type="text"
                            placeholder="Additional description or item details..."
                            maxLength={150}
                            className={styles.textInput}
                            style={{ marginTop: 4, fontSize: "12.5px" }}
                            value={item.subDescription || ""}
                            onChange={(e) => handleUpdateItem(item.id, "subDescription", e.target.value.slice(0, 150))}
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

                  {deleteWarning && (
                    <div className={styles.deleteWarningToast} role="alert">
                      {deleteWarning}
                    </div>
                  )}
                </div>

                {/* Discount & Tax Dropdowns */}
                <div className={styles.summaryRow}>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="discount-type-select" className={styles.fieldLabel}>Discount</label>
                    <div className={styles.selectWrap}>
                      <select
                        id="discount-type-select"
                        className={styles.selectInput}
                        aria-label="Discount type"
                        value={discountType}
                        onChange={(event) => setDiscountType(event.target.value as "PERCENTAGE" | "FIXED")}
                      >
                        <option value="PERCENTAGE">Percentage</option>
                        <option value="FIXED">Fixed amount</option>
                      </select>
                    </div>
                    <div className={styles.selectWrap} style={{ display: discountType === "PERCENTAGE" ? undefined : "none" }}>
                      <select
                        id="discount-percent-select"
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
                    {discountType === "FIXED" && (
                      <input
                        id="discount-fixed-input"
                        type="number"
                        min="0"
                        step="0.01"
                        className={styles.textInput}
                        aria-label="Fixed discount amount"
                        value={discountPercent}
                        onChange={(event) => setDiscountPercent(Math.max(0, Number(event.target.value)))}
                      />
                    )}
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
                    placeholder="Add a note for your client"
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
                        {invoiceNumber || "—"}
                      </div>
                      <div className={styles.paperMetaSub}>
                        Issued {formatDate(issueDate) || "—"}
                      </div>
                      <div className={styles.paperMetaSub}>
                        Due {formatDate(dueDate) || "—"}
                      </div>
                    </div>
                  </div>

                  {/* Items Preview */}
                  <div className={styles.paperTable}>
                    <div className={styles.paperTableHeader}>
                      <span>DESCRIPTION</span>
                      <span>AMOUNT</span>
                    </div>
                    {items.map((it) => {
                      const q = it.quantity > 0 ? it.quantity : 1;
                      const rowTotal = it.rate > 0 ? q * it.rate : 0;
                      return (
                        <div key={it.id} className={styles.paperTableRow}>
                          <span className={!it.description.trim() ? styles.paperItemEmpty : undefined}>
                            {it.description.trim() || "⚠ Item name required"}
                          </span>
                          <strong>{currencySymbol}{rowTotal.toFixed(2)}</strong>
                        </div>
                      );
                    })}
                  </div>

                  {/* Subtotal / Discount / Tax breakdown */}
                  {(discountPercent > 0 || taxPercent > 0) && (
                    <div className={styles.paperBreakdown}>
                      <div className={styles.paperBreakdownRow}>
                        <span>Subtotal</span>
                        <span>{currencySymbol}{subtotal.toFixed(2)}</span>
                      </div>
                      {discountPercent > 0 && (
                        <div className={styles.paperBreakdownRow}>
                          <span>Discount ({discountType === "FIXED" ? `${currencySymbol}${discountPercent.toFixed(2)}` : `${discountPercent}%`})</span>
                          <span>−{currencySymbol}{discountAmount.toFixed(2)}</span>
                        </div>
                      )}
                      {taxPercent > 0 && (
                        <div className={styles.paperBreakdownRow}>
                          <span>Tax ({taxPercent}%)</span>
                          <span>+{currencySymbol}{taxAmount.toFixed(2)}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Total row */}
                  <div className={styles.paperTotalRow}>
                    <span className={styles.paperTotalLabel}>Total due</span>
                    <span className={styles.paperTotalValue}>
                      {currencySymbol}{totalDue.toFixed(2)}
                    </span>
                  </div>

                  {/* Footer note */}
                  <div className={styles.paperFooterNote}>
                    {noteToClient}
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
          </fieldset>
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
                  className={styles.textInput}
                  value={newClientAddress}
                  onChange={(event) => setNewClientAddress(event.target.value)}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Phone</label>
                <input
                  type="tel"
                  maxLength={20}
                  placeholder="+1234567890"
                  className={styles.textInput}
                  value={newClientPhone}
                  onChange={(event) => {
                    setNewClientPhone(event.target.value);
                    if (clientErrors.phone) setClientErrors((prev) => ({ ...prev, phone: undefined }));
                  }}
                />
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
                      setNewClientCountry(e.target.value.slice(0, 60));
                      setIsCountryDropdownOpen(true);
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
                            key={country}
                            type="button"
                            className={`${styles.countryOption} ${newClientCountry.toLowerCase() === country.toLowerCase() ? styles.countryOptionActive : ""}`}
                            onClick={() => {
                              setNewClientCountry(country);
                              setIsCountryDropdownOpen(false);
                            }}
                          >
                            <span>{country}</span>
                            {newClientCountry.toLowerCase() === country.toLowerCase() && (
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
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
