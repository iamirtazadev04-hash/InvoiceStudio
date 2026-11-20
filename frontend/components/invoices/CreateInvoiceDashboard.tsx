"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./CreateInvoiceDashboard.module.css";
import { createClient, listClients, type BackendClient } from "../../lib/api/clients";
import { createInvoice, getNextInvoiceNumber } from "../../lib/api/invoices";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { invoiceSchema, type InvoiceFormValues } from "../../lib/validations/invoice";
import { getAccessToken } from "../../lib/auth/auth-api";
import { fetchUserProfile } from "../../lib/api/settings";
import { getSettings } from "../../services/settings";
import { formatWorkspaceDisplay } from "../../lib/utils/workspace";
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
  initials: string;
}

interface ItemRow {
  id: string;
  description: string;
  subDescription?: string;
  quantity: number;
  rate: number;
}

const EMPTY_CLIENT: ClientOption = {
  id: "",
  name: "",
  email: "",
  address: "",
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
  const searchInputId = useId();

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
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [invoiceNumber, setInvoiceNumber] = useState<string>("");
  const [globalSearchQuery, setGlobalSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const [issueDate, setIssueDate] = useState<string>(todayIso);
  const [dueDate, setDueDate] = useState<string>(initialDueIso);
  const colorInputRef = useRef<HTMLInputElement>(null);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [taxPercent, setTaxPercent] = useState<number>(0);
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
  const [newClientCountry, setNewClientCountry] = useState("");
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false);
  const countryContainerRef = useRef<HTMLDivElement>(null);
  const [clientErrors, setClientErrors] = useState<{ name?: string; email?: string }>({});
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
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>("");
  const [previewModalOpen, setPreviewModalOpen] = useState<boolean>(false);
  const [autoDownloadPdf, setAutoDownloadPdf] = useState<boolean>(false);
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
        const [profile, settings] = await Promise.allSettled([
          fetchUserProfile(),
          getSettings(),
        ]);
        if (active && profile.status === "fulfilled" && profile.value) {
          setUserName(profile.value.name ?? "");
          setUserPhotoURL(profile.value.photoURL);
          setWorkspaceName(profile.value.organizationName ?? "");
          setUserRole(profile.value.organizationRole ?? "");
        }
        if (active && settings.status === "fulfilled" && settings.value) {
          const s = settings.value;
          if (s.businessName) {
            setWorkspaceName(s.businessName);
          }
          if (s.defaultCurrency) {
            const code = s.defaultCurrency.split(" ")[0].trim();
            if (code) {
              setCurrency(code);
            }
          }
          if (s.invoicePrefix && !invoiceNumber) {
            const initialInv = `${s.invoicePrefix.trim()}0001`;
            setInvoiceNumber(initialInv);
            setValue("invoiceNumber", initialInv, { shouldValidate: true });
          }
          if (s.defaultTaxRate !== null && s.defaultTaxRate !== undefined) {
            const rateVal = Number(s.defaultTaxRate);
            const percent = rateVal <= 1 && rateVal > 0 ? rateVal * 100 : rateVal;
            setTaxPercent(percent);
          }
          if (s.defaultNotes) {
            setNoteToClient(s.defaultNotes);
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
        if (active) {
          const mapped: ClientOption[] = fetched.map((bc) => ({
            id: bc.id,
            name: bc.name,
            email: bc.email ?? "",
            address: bc.address ?? "",
            initials:
              bc.name
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("")
                .toUpperCase() || "",
          }));
          setClientOptions(mapped);
        }
      } catch {
        // clients could not be loaded
      }

      try {
        const nextNum = await getNextInvoiceNumber();
        if (active && nextNum) {
          setInvoiceNumber(nextNum);
          setValue("invoiceNumber", nextNum, { shouldValidate: true });
        }
      } catch {}

      if (active) {
        trigger();
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, []);

  // Handle Global Search & Country dropdown click outside and keyboard shortcuts
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setIsSearchFocused(false);
      }
      if (countryContainerRef.current && !countryContainerRef.current.contains(event.target as Node)) {
        setIsCountryDropdownOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const searchInput = document.getElementById(searchInputId) as HTMLInputElement | null;
        searchInput?.focus();
        setIsSearchFocused(true);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [searchInputId]);

  const globalSearchResults = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ id: string; title: string; subtitle: string; type: string; onSelect: () => void }> = [];

    // Match clients
    clientOptions.forEach((client) => {
      if (client.name.toLowerCase().includes(q) || client.email.toLowerCase().includes(q)) {
        results.push({
          id: `client-${client.id}`,
          title: client.name,
          subtitle: client.email || "Client",
          type: "Client",
          onSelect: () => {
            setSelectedClientId(client.id);
            setGlobalSearchQuery("");
            setIsSearchFocused(false);
          },
        });
      }
    });

    // Match templates
    const templates = [
      { name: "Aclonica (Studio)", value: "studio" },
      { name: "Inter (Minimal)", value: "minimal" },
      { name: "Archivo Black (Bold)", value: "bold" },
      { name: "IBM Plex Sans (Essential)", value: "essential" },
      { name: "Playfair Display (Editorial)", value: "editorial" },
      { name: "Space Grotesk (Technical)", value: "technical" },
      { name: "Cormorant Garamond (Classic)", value: "classic" },
      { name: "Fraunces (Friendly)", value: "friendly" },
    ];
    templates.forEach((t) => {
      if (t.name.toLowerCase().includes(q)) {
        results.push({
          id: `template-${t.value}`,
          title: t.name,
          subtitle: "Typography preset",
          type: "Template",
          onSelect: () => {
            setFontPreset(t.value);
            setAccentColor(getInvoiceFontPreset(t.value).accent);
            setGlobalSearchQuery("");
            setIsSearchFocused(false);
          },
        });
      }
    });

    // Match invoice number
    if (invoiceNumber.toLowerCase().includes(q) || "invoice".includes(q)) {
      results.push({
        id: "curr-inv",
        title: invoiceNumber || "Current Invoice",
        subtitle: "Active invoice draft",
        type: "Invoice",
        onSelect: () => {
          setGlobalSearchQuery("");
          setIsSearchFocused(false);
        },
      });
    }

    return results;
  }, [globalSearchQuery, clientOptions, invoiceNumber]);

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
    const errors: { name?: string; email?: string } = {};

    const trimmedName = newClientName.trim();
    if (!trimmedName) {
      errors.name = "Client / Company Name is required.";
    }

    const trimmedEmail = newClientEmail.trim().toLowerCase();
    if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = "Please enter a valid email address";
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

      const formattedAddress = newClientCountry.trim();

      let createdId = "client-" + Date.now();
      const token = getAccessToken();
      if (token) {
        try {
          const bc = await createClient({
            name: trimmedName,
            email: trimmedEmail || undefined,
            address: formattedAddress,
          });
          createdId = bc.id;
        } catch (err) {
          console.warn("Backend client creation failed, saving locally:", err);
        }
      }

      const newC: ClientOption = {
        id: createdId,
        name: trimmedName,
        email: trimmedEmail,
        address: formattedAddress,
        initials,
      };

      setClientOptions((prev) => [newC, ...prev]);
      setSelectedClientId(newC.id);
      setValue("clientId", newC.id, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
      setIsNewClientOpen(false);
      setNewClientName("");
      setNewClientEmail("");
      setNewClientAddress("");
      setNewClientCountry("");
      setClientErrors({});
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
    () => ({ fontPreset, accentColor }),
    [fontPreset, accentColor],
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
      sender: { name: workspaceName },
      client: {
        name: selectedClient.name,
        email: selectedClient.email,
        address: selectedClient.address,
      },
      items: validItems.map((item) => ({
        id: item.id,
        description: item.description.trim() || "Item",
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
      currency,
      issueDate,
      dueDate,
      selectedClient,
      validItems,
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

  async function handleSaveDraft() {
    if (!selectedClientId) {
      setFormError("Select a client first.");
      return;
    }
    if (!invoiceNumber.trim()) {
      setFormError("Invoice number is required.");
      return;
    }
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
      const newInvoiceNumber = invoiceNumber.trim();
      const finalTotal = totalDue;

      const finalItems = items.filter((it) => it.description.trim() || it.rate > 0);

      const newInvoiceRecord = {
        id: "inv-" + Date.now(),
        invoiceNumber: newInvoiceNumber,
        status: "DRAFT" as const,
        currency: currency,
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
            clientId: selectedClientId,
            invoiceNumber: newInvoiceNumber,
            clientName: selectedClient.name,
            clientEmail: selectedClient.email || undefined,
            clientAddress: selectedClient.address || undefined,
            currency: currency,
            issuedAt: isoIssue,
            issueDate: isoIssue,
            dueAt: isoDue,
            dueDate: isoDue,
            paymentTerms: paymentTerms || undefined,
            notes: noteToClient || undefined,
            taxRate: taxPercent > 0 ? taxPercent / 100 : undefined,
            items: finalItems.map((it) => ({
              description: it.description.trim(),
              quantity: it.quantity > 0 ? it.quantity : 1,
              unitPrice: it.rate >= 0 ? it.rate : 0,
            })),
          });
        } catch (apiError: any) {
          console.warn("Backend sync failed:", apiError);
          const errorMsg = apiError?.message || "Failed to save invoice to backend";
          setFormError(errorMsg);
          setIsSaving(false);
          return;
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

  const workspaceInfo = useMemo(() => {
    return formatWorkspaceDisplay(workspaceName, userName);
  }, [workspaceName, userName]);

  return (
    <div className={`${styles.dashboard}${sidebarCollapsed ? ` ${styles.dashboardCollapsed}` : ""}`}>
      {/* Sidebar Navigation */}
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
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {sidebarCollapsed ? <polyline points="9 18 15 12 9 6" /> : <polyline points="15 18 9 12 15 6" />}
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
            <span className={styles.chevronUpDown} aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m7 15 5 5 5-5" />
                <path d="m7 9 5-5 5 5" />
              </svg>
            </span>
          </button>

          {/* Navigation Items */}
          <div className={styles.navGroups}>
            <div className={styles.navGroup}>
              <p className={styles.navHeading}>DASHBOARD</p>
              <div className={styles.navList}>
                <Link href="/dashboard" className={styles.navLink} title="Invoices">
                  <img
                    src="/figma/dashboard/nav-invoices.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Invoices</span>
                </Link>
                <Link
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
                <Link href="/settings" className={styles.navLink} title="Settings">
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
          <div className={styles.searchWrap} ref={searchContainerRef}>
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
              value={globalSearchQuery}
              onChange={(e) => {
                setGlobalSearchQuery(e.target.value);
                setIsSearchFocused(true);
              }}
              onFocus={() => setIsSearchFocused(true)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (globalSearchResults.length > 0) {
                    globalSearchResults[0].onSelect();
                  } else if (globalSearchQuery.trim()) {
                    router.push(`/dashboard?q=${encodeURIComponent(globalSearchQuery.trim())}`);
                  }
                } else if (e.key === "Escape") {
                  setIsSearchFocused(false);
                }
              }}
            />
            <kbd className={styles.searchKbd}>⌘K</kbd>

            {isSearchFocused && globalSearchQuery.trim().length > 0 && (
              <div className={styles.searchDropdown} role="listbox">
                {globalSearchResults.length > 0 ? (
                  globalSearchResults.map((res) => (
                    <button
                      key={res.id}
                      type="button"
                      className={styles.searchResultItem}
                      onClick={res.onSelect}
                    >
                      <div className={styles.searchResultText}>
                        <span className={styles.searchResultTitle}>{res.title}</span>
                        <span className={styles.searchResultSubtitle}>{res.subtitle}</span>
                      </div>
                      <span className={styles.searchResultType}>{res.type}</span>
                    </button>
                  ))
                ) : (
                  <div className={styles.searchNoResults}>
                    No results found for &ldquo;{globalSearchQuery}&rdquo;
                  </div>
                )}
              </div>
            )}
          </div>

          <div className={styles.topbarActions}>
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
                onClick={handleSubmit(handleSaveDraft)}
                disabled={isSaving || !isValid}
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
                      onClick={() => setIsNewClientOpen(true)}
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
                          <span>Discount ({discountPercent}%)</span>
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
