import type {
  DiscountType,
  InvoiceItem,
  NumericInput,
  TaxRate,
} from "./types";

/** The backend persists calculated monetary values to four decimal places. */
export const INVOICE_DECIMAL_PLACES = 4;
const INTERNAL_DECIMAL_PLACES = 12;
const ZERO = BigInt(0);
const ONE = BigInt(1);
const INTERNAL_SCALE = BigInt(10) ** BigInt(INTERNAL_DECIMAL_PLACES);
const OUTPUT_QUANTUM = BigInt(10) ** BigInt(
  INTERNAL_DECIMAL_PLACES - INVOICE_DECIMAL_PLACES,
);

export interface CalculationIssue {
  field: string;
  message: string;
}

export interface CalculatedInvoiceItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  taxableAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
}

export interface InvoiceCalculationResult {
  items: CalculatedInvoiceItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
  paidAmount: number;
  remainingBalance: number;
  isValid: boolean;
  issues: CalculationIssue[];
}

interface ParsedAmount {
  value: bigint;
  empty: boolean;
  invalid: boolean;
}

interface AmountRules {
  field: string;
  maxFractionDigits: number;
  requiredPositive?: boolean;
  maxInclusive?: bigint;
}

function roundHalfEven(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= ZERO) throw new RangeError("Denominator must be positive");

  const sign = numerator < ZERO ? BigInt(-1) : ONE;
  const absolute = numerator < ZERO ? -numerator : numerator;
  const quotient = absolute / denominator;
  const remainder = absolute % denominator;
  const doubledRemainder = remainder * BigInt(2);
  const rounded =
    doubledRemainder > denominator ||
    (doubledRemainder === denominator && quotient % BigInt(2) !== ZERO)
      ? quotient + ONE
      : quotient;

  return rounded * sign;
}

/** Parse a decimal string into 12-place fixed-point units without binary float math. */
function parseFixed(value: NumericInput, maxFractionDigits: number): ParsedAmount {
  if (value === null || value === undefined || value === "") {
    return { value: ZERO, empty: true, invalid: false };
  }

  if (typeof value === "number" && !Number.isFinite(value)) {
    return { value: ZERO, empty: false, invalid: true };
  }

  const input = String(value).trim();
  if (!input) return { value: ZERO, empty: true, invalid: false };

  const match = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(input);
  if (!match) return { value: ZERO, empty: false, invalid: true };

  const sign = match[1] === "-" ? BigInt(-1) : ONE;
  const whole = match[2] ?? "0";
  const fraction = match[3] ?? match[4] ?? "";
  const exponent = Number(match[5] ?? 0);
  if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > 100) {
    return { value: ZERO, empty: false, invalid: true };
  }

  const digits = `${whole}${fraction}`.replace(/^0+(?=\d)/, "");
  const decimalPlaces = fraction.length - exponent;
  if (decimalPlaces > maxFractionDigits || decimalPlaces > INTERNAL_DECIMAL_PLACES) {
    return { value: ZERO, empty: false, invalid: true };
  }

  const shift = INTERNAL_DECIMAL_PLACES - decimalPlaces;
  if (shift < 0) return { value: ZERO, empty: false, invalid: true };

  try {
    const unsignedValue = BigInt(digits || "0") * BigInt(10) ** BigInt(shift);
    return {
      value: unsignedValue * sign,
      empty: false,
      invalid: false,
    };
  } catch {
    return { value: ZERO, empty: false, invalid: true };
  }
}

function parseAmount(
  value: NumericInput,
  rules: AmountRules,
  issues: CalculationIssue[],
): bigint {
  const parsed = parseFixed(value, rules.maxFractionDigits);
  if (parsed.invalid) {
    issues.push({ field: rules.field, message: "Enter a valid number." });
    return ZERO;
  }
  if (parsed.value < ZERO) {
    issues.push({ field: rules.field, message: "Value cannot be negative." });
    return ZERO;
  }
  if (rules.requiredPositive && !parsed.empty && parsed.value === ZERO) {
    issues.push({ field: rules.field, message: "Quantity must be greater than zero." });
    return ZERO;
  }
  if (rules.maxInclusive !== undefined && parsed.value > rules.maxInclusive) {
    issues.push({ field: rules.field, message: "Value is above the allowed maximum." });
    return ZERO;
  }

  return parsed.value;
}

function roundToInvoicePrecision(value: bigint): bigint {
  return roundHalfEven(value, OUTPUT_QUANTUM) * OUTPUT_QUANTUM;
}

function asNumber(value: bigint): number {
  return Number(value) / Number(INTERNAL_SCALE);
}

function applyDiscount(
  base: bigint,
  type: DiscountType,
  value: bigint,
): bigint {
  if (type === "PERCENTAGE") {
    return roundToInvoicePrecision(
      roundHalfEven(base * value, BigInt(100) * INTERNAL_SCALE),
    );
  }
  if (type === "FIXED") {
    return base < value ? base : roundToInvoicePrecision(value);
  }
  return ZERO;
}

function getDiscountType(type: DiscountType | undefined): DiscountType {
  return type ?? "NONE";
}

function parseTaxRate(
  value: TaxRate,
  field: string,
  issues: CalculationIssue[],
): bigint {
  // API rates are fractions (0.2 means 20%) and allow six fractional digits.
  return parseAmount(
    value,
    {
      field,
      maxFractionDigits: 6,
      maxInclusive: INTERNAL_SCALE,
    },
    issues,
  );
}

function getDiscountValue(
  value: NumericInput,
  type: DiscountType,
  field: string,
  issues: CalculationIssue[],
): bigint {
  const parsed = parseAmount(
    value,
    {
      field,
      maxFractionDigits: 4,
      maxInclusive:
        type === "PERCENTAGE" ? BigInt(100) * INTERNAL_SCALE : undefined,
    },
    issues,
  );
  return parsed;
}

export interface InvoiceCalculationInput {
  items: readonly InvoiceItem[];
  taxRate?: TaxRate;
  discountType?: DiscountType;
  discountValue?: NumericInput;
  shippingAmount?: NumericInput;
  paidAmount?: NumericInput;
}

/**
 * Calculate invoice totals using 12-place integer arithmetic and the backend's
 * four-place HALF_EVEN monetary rounding rules. Empty fields count as zero so
 * partially completed forms remain usable; invalid inputs are reported and
 * safely treated as zero in the returned preview totals.
 */
export function calculateInvoice(
  invoice: InvoiceCalculationInput,
): InvoiceCalculationResult {
  const issues: CalculationIssue[] = [];
  const defaultTaxRate = parseTaxRate(invoice.taxRate, "taxRate", issues);

  const internalItems = invoice.items.map((item, index) => {
    const prefix = `items.${index}`;
    const quantity = parseAmount(
      item.quantity,
      {
        field: `${prefix}.quantity`,
        maxFractionDigits: 4,
        requiredPositive: true,
      },
      issues,
    );
    const unitPrice = parseAmount(
      item.unitPrice,
      { field: `${prefix}.unitPrice`, maxFractionDigits: 4 },
      issues,
    );
    const grossAmount = roundToInvoicePrecision(
      roundHalfEven(quantity * unitPrice, INTERNAL_SCALE),
    );
    const lineDiscountType = getDiscountType(item.discountType);
    const lineDiscountValue = getDiscountValue(
      item.discountValue,
      lineDiscountType,
      `${prefix}.discountValue`,
      issues,
    );
    const discountAmount = applyDiscount(
      grossAmount,
      lineDiscountType,
      lineDiscountValue,
    );
    const taxableAmount = roundToInvoicePrecision(grossAmount - discountAmount);
    const taxRate =
      item.taxRate === undefined || item.taxRate === null || item.taxRate === ""
        ? defaultTaxRate
        : parseTaxRate(item.taxRate, `${prefix}.taxRate`, issues);

    return {
      source: item,
      quantity,
      unitPrice,
      discountAmount,
      taxableAmount,
      taxRate,
      taxAmount: ZERO,
      totalAmount: ZERO,
    };
  });

  const subtotal = roundToInvoicePrecision(
    internalItems.reduce((sum, item) => sum + item.taxableAmount, ZERO),
  );
  const globalDiscountType = getDiscountType(invoice.discountType);
  const globalDiscountValue = getDiscountValue(
    invoice.discountValue,
    globalDiscountType,
    "discountValue",
    issues,
  );
  const discountAmount = applyDiscount(
    subtotal,
    globalDiscountType,
    globalDiscountValue,
  );
  let distributedDiscount = ZERO;
  let totalTax = ZERO;

  internalItems.forEach((item, index) => {
    // Match the backend: allocate invoice-wide discounts proportionally, then
    // assign the final rounding remainder to the last line so allocations sum exactly.
    const allocatedDiscount =
      index === internalItems.length - 1
        ? discountAmount - distributedDiscount
        : subtotal === ZERO
          ? ZERO
          : roundToInvoicePrecision(
              roundHalfEven(
                discountAmount * item.taxableAmount,
                subtotal,
              ),
            );
    distributedDiscount += allocatedDiscount;

    const netTaxable = item.taxableAmount - allocatedDiscount;
    item.taxAmount = roundToInvoicePrecision(
      roundHalfEven(netTaxable * item.taxRate, INTERNAL_SCALE),
    );
    item.totalAmount = roundToInvoicePrecision(netTaxable + item.taxAmount);
    totalTax += item.taxAmount;
  });

  totalTax = roundToInvoicePrecision(totalTax);
  const shippingAmount = roundToInvoicePrecision(
    parseAmount(
      invoice.shippingAmount,
      { field: "shippingAmount", maxFractionDigits: 4 },
      issues,
    ),
  );
  const afterDiscount = roundToInvoicePrecision(subtotal - discountAmount);
  const totalAmount = roundToInvoicePrecision(
    afterDiscount + totalTax + shippingAmount,
  );
  const requestedPaidAmount = roundToInvoicePrecision(
    parseAmount(
      invoice.paidAmount,
      { field: "paidAmount", maxFractionDigits: 4 },
      issues,
    ),
  );
  const paidAmount = requestedPaidAmount > totalAmount ? totalAmount : requestedPaidAmount;
  if (requestedPaidAmount > totalAmount) {
    issues.push({
      field: "paidAmount",
      message: "Paid amount cannot exceed the invoice total.",
    });
  }

  return {
    items: internalItems.map((item) => ({
      id: item.source.id,
      description: item.source.description.trim(),
      quantity: asNumber(item.quantity),
      unitPrice: asNumber(item.unitPrice),
      discountAmount: asNumber(item.discountAmount),
      taxableAmount: asNumber(item.taxableAmount),
      taxRate: asNumber(item.taxRate),
      taxAmount: asNumber(item.taxAmount),
      totalAmount: asNumber(item.totalAmount),
    })),
    subtotal: asNumber(subtotal),
    discountAmount: asNumber(discountAmount),
    taxAmount: asNumber(totalTax),
    shippingAmount: asNumber(shippingAmount),
    totalAmount: asNumber(totalAmount),
    paidAmount: asNumber(paidAmount),
    remainingBalance: asNumber(totalAmount - paidAmount),
    isValid: issues.length === 0,
    issues,
  };
}
