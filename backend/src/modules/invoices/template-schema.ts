export type InvoiceTemplateId =
  | 'classic'
  | 'minimal'
  | 'bold'
  | 'studio'
  | 'essential'
  | 'executive';

const GALLERY_COLORS = [
  'forest-green',
  'sky-blue',
  'charcoal',
  'royal-purple',
  'brick-red',
  'sand',
  'deep-teal',
  'apricot',
] as const;

const FIXED_GALLERY_TEMPLATE_IDS = [
  'gallery-ochre-ledger',
  'gallery-indigo-architect',
  'gallery-blueprint-professional',
  'gallery-rose-modern',
  'gallery-lime-geometric',
  'gallery-teal-horizon',
  'gallery-violet-split',
  'gallery-midnight-tech',
  'gallery-sunset-editorial',
  'gallery-beige-editorial',
  'gallery-terracotta-creative',
  'gallery-forest-corporate',
  'gallery-charcoal-executive',
  'gallery-blue-modern',
] as const;

export const SUPPORTED_INVOICE_TEMPLATE_IDS: readonly string[] = [
  'classic',
  'minimal',
  'bold',
  'studio',
  'essential',
  'executive',
  'minimal-blue-geometric',
  'classic-black',
  'classic-forest-green',
  'classic-purple',
  'minimal-beige',
  'modern-blue',
  'classic-blue',
  'azure-dark',
  'teal-yellow',
  'floral-purple',
  'artistic-purple',
  'modern-teal',
  ...(['gallery-classic-', 'gallery-banner-', 'gallery-side-', 'gallery-min-'] as const)
    .flatMap((prefix) => GALLERY_COLORS.map((color) => `${prefix}${color}`)),
  ...FIXED_GALLERY_TEMPLATE_IDS,
];
const supportedTemplateIds = new Set(SUPPORTED_INVOICE_TEMPLATE_IDS);

export type InvoiceTemplateFieldType =
  | 'text'
  | 'email'
  | 'date'
  | 'number'
  | 'select'
  | 'textarea'
  | 'object'
  | 'array';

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

export interface InvoiceTemplateFieldSchema {
  id: InvoiceTemplateId;
  fields: readonly InvoiceTemplateFieldDefinition[];
}

const COMMON_FIELDS: readonly InvoiceTemplateFieldDefinition[] = [
  { name: 'clientId', label: 'Client', type: 'select', required: false, validation: { pattern: '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' } },
  { name: 'clientName', label: 'Client name', type: 'text', required: false, validation: { maxLength: 255 } },
  { name: 'clientCompany', label: 'Client company', type: 'text', required: false, validation: { maxLength: 255 } },
  { name: 'invoiceNumber', label: 'Invoice number', type: 'text', required: true, validation: { maxLength: 32, pattern: '^[a-zA-Z0-9-]+$' } },
  { name: 'issueDate', label: 'Issue date', type: 'date', required: true },
  { name: 'dueDate', label: 'Due date', type: 'date', required: true },
  { name: 'currency', label: 'Currency', type: 'select', required: true, validation: { pattern: '^[A-Z]{3}$' } },
  { name: 'fontKey', label: 'Invoice font', type: 'select', required: false, validation: { pattern: '^(studio|minimal|bold|essential|editorial|technical|classic|friendly|sys-[a-z-]+)$' } },
  { name: 'accentColor', label: 'Accent color', type: 'text', required: false, validation: { pattern: '^#[\\da-fA-F]{6}$' } },
  { name: 'items', label: 'Invoice items', type: 'array', required: true, validation: { minItems: 1 } },
  { name: 'clientEmail', label: 'Client email', type: 'email', required: false, validation: { maxLength: 320 } },
  { name: 'clientPhone', label: 'Client phone', type: 'text', required: false, validation: { maxLength: 16, pattern: '^\\+[1-9]\\d{1,14}$' } },
  { name: 'clientAddress', label: 'Client address', type: 'textarea', required: false, validation: { maxLength: 4000 } },
];

const TEMPLATE_FIELDS: Record<string, InvoiceTemplateFieldDefinition> = {
  brandTagline: { name: 'brandTagline', label: 'Brand tagline', type: 'text', required: false, validation: { maxLength: 255 } },
  globalDiscountType: { name: 'globalDiscountType', label: 'Discount type', type: 'select', required: false, validation: { options: ['NONE', 'PERCENTAGE', 'FIXED'] } },
  globalDiscountValue: { name: 'globalDiscountValue', label: 'Discount', type: 'number', required: false, validation: { min: 0, max: 100000000 } },
  taxRate: { name: 'taxRate', label: 'Tax rate', type: 'number', required: false, validation: { min: 0, max: 1 } },
  shippingAmount: { name: 'shippingAmount', label: 'Shipping', type: 'number', required: false, validation: { min: 0 } },
  depositPaid: { name: 'depositPaid', label: 'Deposit paid', type: 'number', required: false, validation: { min: 0 } },
  bankDetails: { name: 'bankDetails', label: 'Bank details', type: 'object', required: false },
  'bankDetails.bankName': { name: 'bankDetails.bankName', label: 'Bank name', type: 'text', required: false, validation: { maxLength: 120 } },
  'bankDetails.bankAccountNumber': { name: 'bankDetails.bankAccountNumber', label: 'Account / IBAN', type: 'text', required: false, validation: { maxLength: 120 } },
  paymentTerms: { name: 'paymentTerms', label: 'Payment terms', type: 'select', required: false, validation: { options: ['Due on receipt', 'Net 14 days', 'Net 30 days', 'Net 60 days'] } },
  paymentMethod: { name: 'paymentMethod', label: 'Payment method', type: 'select', required: false, validation: { options: ['Bank transfer', 'Credit card', 'Stripe', 'PayPal', 'Cash'] } },
  notes: { name: 'notes', label: 'Notes', type: 'textarea', required: false, validation: { maxLength: 2000 } },
};

function schema(id: InvoiceTemplateId, optionalFields: readonly string[]): InvoiceTemplateFieldSchema {
  return {
    id,
    fields: [
      ...COMMON_FIELDS,
      ...optionalFields.map((name) => {
        const field = TEMPLATE_FIELDS[name];
        if (!field) throw new Error(`Unknown invoice template field: ${name}`);
        return field;
      }),
    ],
  };
}

export const INVOICE_TEMPLATE_FIELD_SCHEMAS: Record<InvoiceTemplateId, InvoiceTemplateFieldSchema> = {
  classic: schema('classic', ['brandTagline', 'globalDiscountType', 'globalDiscountValue', 'taxRate', 'bankDetails', 'bankDetails.bankName', 'bankDetails.bankAccountNumber', 'paymentTerms', 'paymentMethod', 'notes']),
  minimal: schema('minimal', ['globalDiscountType', 'globalDiscountValue', 'taxRate', 'paymentTerms', 'paymentMethod', 'notes']),
  bold: schema('bold', ['brandTagline', 'globalDiscountType', 'globalDiscountValue', 'taxRate', 'depositPaid', 'bankDetails', 'bankDetails.bankName', 'bankDetails.bankAccountNumber', 'paymentTerms', 'paymentMethod', 'notes']),
  studio: schema('studio', ['brandTagline', 'globalDiscountType', 'globalDiscountValue', 'taxRate', 'shippingAmount', 'depositPaid', 'paymentTerms', 'paymentMethod', 'notes']),
  essential: schema('essential', ['globalDiscountType', 'globalDiscountValue', 'taxRate', 'paymentTerms', 'paymentMethod']),
  executive: schema('executive', ['brandTagline', 'globalDiscountType', 'globalDiscountValue', 'taxRate', 'shippingAmount', 'depositPaid', 'bankDetails', 'bankDetails.bankName', 'bankDetails.bankAccountNumber', 'paymentTerms', 'paymentMethod', 'notes']),
};

export function getInvoiceTemplateSchemaId(value: unknown): InvoiceTemplateId | null {
  if (typeof value !== 'string' || !supportedTemplateIds.has(value)) return null;
  if (Object.prototype.hasOwnProperty.call(INVOICE_TEMPLATE_FIELD_SCHEMAS, value)) {
    return value as InvoiceTemplateId;
  }
  if ((FIXED_GALLERY_TEMPLATE_IDS as readonly string[]).includes(value)) return 'executive';
  if (value.startsWith('gallery-banner-')) return 'studio';
  if (value.startsWith('gallery-side-')) return 'minimal';
  if (value.startsWith('gallery-min-')) return 'executive';
  if (value.startsWith('gallery-classic-') || value.startsWith('classic-')) return 'classic';
  if (value === 'minimal-blue-geometric' || value === 'minimal-beige') return 'minimal';
  if (value === 'modern-blue' || value === 'modern-teal') return 'studio';
  if (value === 'azure-dark') return 'bold';
  if (value === 'teal-yellow' || value === 'floral-purple') return 'essential';
  if (value === 'artistic-purple') return 'executive';
  return null;
}

export function isInvoiceTemplateId(value: unknown): value is string {
  return getInvoiceTemplateSchemaId(value) !== null;
}

export interface InvoiceTemplateValidationOptions {
  allowMissingInvoiceNumber?: boolean;
}

export interface InvoiceTemplateValidationOptions {
  allowMissingInvoiceNumber?: boolean;
}

export function validateInvoiceTemplateData(
  templateId: unknown,
  payload: Record<string, unknown>,
  options: InvoiceTemplateValidationOptions = {},
): Record<string, string> {
  const schemaId = getInvoiceTemplateSchemaId(templateId);
  if (!schemaId) {
    return { templateKey: 'Choose one of the available invoice templates.' };
  }

  const schema = INVOICE_TEMPLATE_FIELD_SCHEMAS[schemaId];
  const fieldErrors: Record<string, string> = {};
  const allowedNames = new Set(schema.fields.map((field) => field.name));
  const optionalNames = Object.keys(TEMPLATE_FIELDS);

  for (const name of optionalNames) {
    if (!allowedNames.has(name) && payload[name] !== undefined && payload[name] !== null) {
      fieldErrors[name] = `${TEMPLATE_FIELDS[name]?.label ?? name} is not part of the ${schemaId} template.`;
    }
  }

  if (!payload.clientId && (typeof payload.clientName !== 'string' || !payload.clientName.trim())) {
    fieldErrors.clientId = 'Select a client or enter a client name.';
  }

  for (const field of schema.fields) {
    const value = field.name.split('.').reduce<unknown>((current, part) => {
      if (!current || typeof current !== 'object') return undefined;
      return (current as Record<string, unknown>)[part];
    }, payload);
    const empty = value === undefined || value === null || value === '';
    if (field.required && empty) {
      if (options.allowMissingInvoiceNumber && field.name === 'invoiceNumber') continue;
      fieldErrors[field.name] = `${field.label} is required.`;
      continue;
    }
    if (empty) continue;

    if (field.type === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        fieldErrors[field.name] = `${field.label} must be a valid number.`;
      } else if (field.validation?.min !== undefined && value < field.validation.min) {
        fieldErrors[field.name] = `${field.label} must be at least ${field.validation.min}.`;
      } else if (field.validation?.max !== undefined && value > field.validation.max) {
        fieldErrors[field.name] = `${field.label} must be at most ${field.validation.max}.`;
      }
    }

    if (typeof value === 'string') {
      if (field.validation?.maxLength !== undefined && value.length > field.validation.maxLength) {
        fieldErrors[field.name] = `${field.label} must be ${field.validation.maxLength} characters or fewer.`;
      }
      if (field.validation?.pattern && !new RegExp(field.validation.pattern).test(value)) {
        fieldErrors[field.name] = `${field.label} has an invalid format.`;
      }
      if (field.validation?.options && !field.validation.options.includes(value)) {
        fieldErrors[field.name] = `Choose a valid ${field.label.toLowerCase()}.`;
      }
    }

    if (field.type === 'select' && typeof value !== 'string') {
      fieldErrors[field.name] = `Choose a valid ${field.label.toLowerCase()}.`;
    }

    if (field.type === 'array') {
      if (!Array.isArray(value)) {
        fieldErrors[field.name] = `${field.label} must be a list.`;
      } else if (field.validation?.minItems && value.length < field.validation.minItems) {
        fieldErrors[field.name] = `Add at least ${field.validation.minItems} invoice item.`;
      }
    }

    if (field.type === 'object' && (!value || typeof value !== 'object' || Array.isArray(value))) {
      fieldErrors[field.name] = `${field.label} must be an object.`;
    }
  }

  const bankDetails = payload.bankDetails;
  if (bankDetails && typeof bankDetails === 'object' && !Array.isArray(bankDetails)) {
    for (const [name, value] of Object.entries(bankDetails)) {
      if (typeof value !== 'string') {
        fieldErrors[`bankDetails.${name}`] = 'Bank detail values must be text.';
      } else if (value.length > 120) {
        fieldErrors[`bankDetails.${name}`] = 'Bank detail values must be 120 characters or fewer.';
      }
    }
  }

  return fieldErrors;
}
