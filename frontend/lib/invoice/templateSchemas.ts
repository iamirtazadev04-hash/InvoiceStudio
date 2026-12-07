import {
  getInvoiceFontPreset,
  getInvoiceTemplateBaseLayout,
  isInvoiceTemplateId,
  TEMPLATE_FONT_PRESETS,
  type InvoiceFontPresetId,
  type InvoiceTemplateId,
} from "./theme";

export interface InvoiceTemplateSections {
  brandTagline: boolean;
  taxAndDiscount: boolean;
  shipping: boolean;
  deposit: boolean;
  bankDetails: boolean;
  paymentDetails: boolean;
  notes: boolean;
}

export interface InvoiceTemplateLabels {
  notesLabel: string;
  notesPlaceholder: string;
  taglinePlaceholder: string;
}

export type InvoiceTemplateFieldType =
  | "text"
  | "email"
  | "date"
  | "number"
  | "select"
  | "textarea"
  | "object"
  | "array";

export interface InvoiceTemplateFieldDefinition {
  name: string;
  label: string;
  type: InvoiceTemplateFieldType;
  required: boolean;
  validation?: {
    min?: number;
    max?: number;
    maxLength?: number;
    pattern?: string;
    minItems?: number;
    options?: readonly string[];
  };
}

export interface InvoiceTemplateSchema {
  id: InvoiceTemplateId;
  label: string;
  description: string;
  defaultFontPreset: InvoiceFontPresetId;
  defaultAccentColor: string;
  sections: InvoiceTemplateSections;
  labels: InvoiceTemplateLabels;
  fields: readonly InvoiceTemplateFieldDefinition[];
}

const COMMON_FIELDS: readonly InvoiceTemplateFieldDefinition[] = [
  { name: "clientId", label: "Client", type: "select", required: false },
  { name: "clientName", label: "Client name", type: "text", required: false, validation: { maxLength: 255 } },
  { name: "clientCompany", label: "Client company", type: "text", required: false, validation: { maxLength: 255 } },
  { name: "invoiceNumber", label: "Invoice number", type: "text", required: true, validation: { maxLength: 32, pattern: "^[a-zA-Z0-9-]+$" } },
  { name: "issueDate", label: "Issue date", type: "date", required: true },
  { name: "dueDate", label: "Due date", type: "date", required: true },
  { name: "currency", label: "Currency", type: "select", required: true, validation: { pattern: "^[A-Z]{3}$" } },
  { name: "fontKey", label: "Invoice font", type: "select", required: false, validation: { options: ["studio", "minimal", "bold", "essential", "editorial", "technical", "classic", "friendly"] } },
  { name: "accentColor", label: "Accent color", type: "text", required: false, validation: { pattern: "^#[\\da-fA-F]{6}$" } },
  { name: "items", label: "Invoice items", type: "array", required: true, validation: { minItems: 1 } },
  { name: "clientEmail", label: "Client email", type: "email", required: false, validation: { maxLength: 320 } },
  { name: "clientPhone", label: "Client phone", type: "text", required: false, validation: { maxLength: 16, pattern: "^\\+[1-9]\\d{1,14}$" } },
  { name: "clientAddress", label: "Client address", type: "textarea", required: false, validation: { maxLength: 4000 } },
];

const TEMPLATE_FIELDS: Record<string, InvoiceTemplateFieldDefinition> = {
  brandTagline: { name: "brandTagline", label: "Brand tagline", type: "text", required: false, validation: { maxLength: 255 } },
  globalDiscountType: { name: "globalDiscountType", label: "Discount type", type: "select", required: false, validation: { options: ["NONE", "PERCENTAGE", "FIXED"] } },
  globalDiscountValue: { name: "globalDiscountValue", label: "Discount", type: "number", required: false, validation: { min: 0 } },
  taxRate: { name: "taxRate", label: "Tax", type: "number", required: false, validation: { min: 0, max: 1 } },
  shippingAmount: { name: "shippingAmount", label: "Shipping", type: "number", required: false, validation: { min: 0 } },
  depositPaid: { name: "depositPaid", label: "Deposit paid", type: "number", required: false, validation: { min: 0 } },
  bankDetails: { name: "bankDetails", label: "Bank details", type: "object", required: false },
  "bankDetails.bankName": { name: "bankDetails.bankName", label: "Bank name", type: "text", required: false, validation: { maxLength: 120 } },
  "bankDetails.bankAccountNumber": { name: "bankDetails.bankAccountNumber", label: "Account / IBAN", type: "text", required: false, validation: { maxLength: 120 } },
  paymentTerms: { name: "paymentTerms", label: "Payment terms", type: "select", required: false, validation: { options: ["Due on receipt", "Net 14 days", "Net 30 days", "Net 60 days"] } },
  paymentMethod: { name: "paymentMethod", label: "Payment method", type: "select", required: false, validation: { options: ["Bank transfer", "Credit card", "Stripe", "PayPal", "Cash"] } },
  notes: { name: "notes", label: "Notes", type: "textarea", required: false, validation: { maxLength: 500 } },
};

function templateFields(...names: string[]): InvoiceTemplateFieldDefinition[] {
  return [...COMMON_FIELDS, ...names.map((name) => TEMPLATE_FIELDS[name])];
}

export const INVOICE_TEMPLATE_SCHEMAS:
  & Record<
      "classic" | "minimal" | "bold" | "studio" | "essential" | "executive",
      InvoiceTemplateSchema
    >
  & Partial<Record<Exclude<InvoiceTemplateId,
      "classic" | "minimal" | "bold" | "studio" | "essential" | "executive"
    >, InvoiceTemplateSchema>> = {
  classic: {
    id: "classic",
    label: "Classic",
    description: "Traditional business invoice with tax, discount, and bank details.",
    defaultFontPreset: TEMPLATE_FONT_PRESETS.classic,
    defaultAccentColor: getInvoiceFontPreset(TEMPLATE_FONT_PRESETS.classic).accent,
    sections: {
      brandTagline: true,
      taxAndDiscount: true,
      shipping: false,
      deposit: false,
      bankDetails: true,
      paymentDetails: true,
      notes: true,
    },
    fields: templateFields("brandTagline", "globalDiscountType", "globalDiscountValue", "taxRate", "bankDetails", "bankDetails.bankName", "bankDetails.bankAccountNumber", "paymentTerms", "paymentMethod", "notes"),
    labels: {
      notesLabel: "Note to client",
      notesPlaceholder: "Add payment instructions or a thank-you note",
      taglinePlaceholder: "Your business tagline",
    },
  },
  minimal: {
    id: "minimal",
    label: "Minimal",
    description: "Streamlined freelancer layout focused on line items and due date.",
    defaultFontPreset: TEMPLATE_FONT_PRESETS.minimal,
    defaultAccentColor: "#b69b73",
    sections: {
      brandTagline: false,
      taxAndDiscount: true,
      shipping: false,
      deposit: false,
      bankDetails: false,
      paymentDetails: true,
      notes: true,
    },
    fields: templateFields("globalDiscountType", "globalDiscountValue", "taxRate", "paymentTerms", "paymentMethod", "notes"),
    labels: {
      notesLabel: "Note to client",
      notesPlaceholder: "Brief note or project reference",
      taglinePlaceholder: "Independent studio",
    },
  },
  bold: {
    id: "bold",
    label: "Bold",
    description: "High-contrast agency invoice with brand tagline and deposit tracking.",
    defaultFontPreset: TEMPLATE_FONT_PRESETS.bold,
    defaultAccentColor: getInvoiceFontPreset(TEMPLATE_FONT_PRESETS.bold).accent,
    sections: {
      brandTagline: true,
      taxAndDiscount: true,
      shipping: false,
      deposit: true,
      bankDetails: true,
      paymentDetails: true,
      notes: true,
    },
    fields: templateFields("brandTagline", "globalDiscountType", "globalDiscountValue", "taxRate", "depositPaid", "bankDetails", "bankDetails.bankName", "bankDetails.bankAccountNumber", "paymentTerms", "paymentMethod", "notes"),
    labels: {
      notesLabel: "Scope & payment note",
      notesPlaceholder: "Include milestone summary or deposit terms",
      taglinePlaceholder: "e.g. Digital Product & Brand Agency",
    },
  },
  studio: {
    id: "studio",
    label: "Studio",
    description: "Creative studio layout supporting tagline, shipping, and deposits.",
    defaultFontPreset: TEMPLATE_FONT_PRESETS.studio,
    defaultAccentColor: "#dfc79d",
    sections: {
      brandTagline: true,
      taxAndDiscount: true,
      shipping: true,
      deposit: true,
      bankDetails: false,
      paymentDetails: true,
      notes: true,
    },
    fields: templateFields("brandTagline", "globalDiscountType", "globalDiscountValue", "taxRate", "shippingAmount", "depositPaid", "paymentTerms", "paymentMethod", "notes"),
    labels: {
      notesLabel: "Project & delivery notes",
      notesPlaceholder: "Add deliverables, revisions, or shipping details",
      taglinePlaceholder: "e.g. Design & Creative Studio",
    },
  },
  essential: {
    id: "essential",
    label: "Essential",
    description: "Compact receipt-style invoice with fast tax and payment options.",
    defaultFontPreset: TEMPLATE_FONT_PRESETS.essential,
    defaultAccentColor: getInvoiceFontPreset(TEMPLATE_FONT_PRESETS.essential).accent,
    sections: {
      brandTagline: false,
      taxAndDiscount: true,
      shipping: false,
      deposit: false,
      bankDetails: false,
      paymentDetails: true,
      notes: false,
    },
    fields: templateFields("globalDiscountType", "globalDiscountValue", "taxRate", "paymentTerms", "paymentMethod"),
    labels: {
      notesLabel: "Note to client",
      notesPlaceholder: "Quick receipt or payment confirmation note",
      taglinePlaceholder: "Your business tagline",
    },
  },
  executive: {
    id: "executive",
    label: "Executive",
    description: "Editorial consulting invoice with full banking, retainer, and terms.",
    defaultFontPreset: TEMPLATE_FONT_PRESETS.executive,
    defaultAccentColor: getInvoiceFontPreset(TEMPLATE_FONT_PRESETS.executive).accent,
    sections: {
      brandTagline: true,
      taxAndDiscount: true,
      shipping: true,
      deposit: true,
      bankDetails: true,
      paymentDetails: true,
      notes: true,
    },
    fields: templateFields("brandTagline", "globalDiscountType", "globalDiscountValue", "taxRate", "shippingAmount", "depositPaid", "bankDetails", "bankDetails.bankName", "bankDetails.bankAccountNumber", "paymentTerms", "paymentMethod", "notes"),
    labels: {
      notesLabel: "Engagement terms & notes",
      notesPlaceholder: "Specify retainer reference, wire instructions, or terms",
      taglinePlaceholder: "e.g. Strategy & Advisory Partners",
    },
  },
};

export function getTemplateSchema(templateKey?: string | null): InvoiceTemplateSchema {
  if (isInvoiceTemplateId(templateKey)) {
    const baseTemplate = getInvoiceTemplateBaseLayout(templateKey);
    return INVOICE_TEMPLATE_SCHEMAS[baseTemplate] ?? INVOICE_TEMPLATE_SCHEMAS.classic!;
  }
  return INVOICE_TEMPLATE_SCHEMAS.classic!;
}

export function hasTemplateField(
  schema: InvoiceTemplateSchema,
  fieldName: string,
): boolean {
  return schema.fields.some((field) => field.name === fieldName);
}

export function getTemplateField(
  schema: InvoiceTemplateSchema,
  fieldName: string,
): InvoiceTemplateFieldDefinition | undefined {
  return schema.fields.find((field) => field.name === fieldName);
}

export function validateTemplateFieldValues(
  schema: InvoiceTemplateSchema,
  values: Record<string, unknown>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of schema.fields) {
    const value = field.name.split(".").reduce<unknown>((current, part) => {
      if (!current || typeof current !== "object") return undefined;
      return (current as Record<string, unknown>)[part];
    }, values);
    const empty = value === undefined || value === null || value === "";
    if (field.required && (empty || (Array.isArray(value) && value.length === 0))) {
      errors[field.name] = `${field.label} is required.`;
      continue;
    }
    if (empty) continue;

    if (field.type === "number") {
      if (typeof value !== "number" || !Number.isFinite(value)) {
        errors[field.name] = `${field.label} must be a valid number.`;
        continue;
      }
      if (field.validation?.min !== undefined && value < field.validation.min) {
        errors[field.name] = `${field.label} must be at least ${field.validation.min}.`;
      } else if (field.validation?.max !== undefined && value > field.validation.max) {
        errors[field.name] = `${field.label} must be at most ${field.validation.max}.`;
      }
      continue;
    }

    if (["text", "email", "date", "select", "textarea"].includes(field.type)) {
      if (typeof value !== "string") {
        errors[field.name] = `${field.label} must be text.`;
        continue;
      }
      if (field.validation?.maxLength !== undefined && value.length > field.validation.maxLength) {
        errors[field.name] = `${field.label} must be ${field.validation.maxLength} characters or fewer.`;
      }
      if (field.validation?.pattern && !new RegExp(field.validation.pattern).test(value)) {
        errors[field.name] = `${field.label} has an invalid format.`;
      }
      if (field.validation?.options && !field.validation.options.includes(value)) {
        errors[field.name] = `Choose a valid ${field.label.toLowerCase()}.`;
      }
      if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        errors[field.name] = `Enter a valid ${field.label.toLowerCase()}.`;
      }
      continue;
    }

    if (field.type === "array") {
      if (!Array.isArray(value)) {
        errors[field.name] = `${field.label} must be a list.`;
      } else if (field.validation?.minItems && value.length < field.validation.minItems) {
        errors[field.name] = `Add at least ${field.validation.minItems} invoice item.`;
      }
      continue;
    }

    if (field.type === "object" && (!value || typeof value !== "object" || Array.isArray(value))) {
      errors[field.name] = `${field.label} must be an object.`;
    }
  }
  if ((!values.clientId || values.clientId === "") && (typeof values.clientName !== "string" || !values.clientName.trim())) {
    errors.clientId = "Select a client or enter a client name.";
  }
  return errors;
}
