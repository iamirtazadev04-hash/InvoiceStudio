import { DiscountType, Prisma } from '@prisma/client';
import { InvoiceItemDto } from './dto/invoice-item.dto';

export class InvoiceCalculationError extends Error {}

const Decimal = Prisma.Decimal;
const SCALE = 4;
const ROUNDING = Decimal.ROUND_HALF_EVEN;

export interface CalculatedLine {
  position: number;
  description: string;
  quantity: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  discountType: DiscountType;
  discountValue: Prisma.Decimal;
  taxRate: Prisma.Decimal;
  grossAmount: Prisma.Decimal;
  discountAmount: Prisma.Decimal;
  taxableAmount: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
}

export interface InvoiceTotals {
  items: CalculatedLine[];
  subtotal: Prisma.Decimal;
  globalDiscount: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
  shippingAmount: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  depositPaid: Prisma.Decimal;
  balanceDue: Prisma.Decimal;
}

function amount(value: number | undefined, field: string): Prisma.Decimal {
  const result = new Decimal(value ?? 0);
  if (!result.isFinite() || result.isNegative()) {
    throw new InvoiceCalculationError(`${field} must be a non-negative finite amount`);
  }
  return result;
}

function discount(
  base: Prisma.Decimal,
  type: DiscountType,
  value: Prisma.Decimal,
  field: string,
): Prisma.Decimal {
  if (type === DiscountType.PERCENTAGE) {
    if (value.greaterThan(100)) {
      throw new InvoiceCalculationError(`${field} percentage cannot exceed 100`);
    }
    return base.mul(value).div(100).toDecimalPlaces(SCALE, ROUNDING);
  }
  return type === DiscountType.FIXED
    ? Decimal.min(base, value).toDecimalPlaces(SCALE, ROUNDING)
    : new Decimal(0);
}

export function calculateInvoice(
  itemInputs: InvoiceItemDto[],
  options: {
    taxRate?: number;
    globalDiscountType?: DiscountType;
    globalDiscountValue?: number;
    shippingAmount?: number;
    depositPaid?: number;
  },
): InvoiceTotals {
  const defaultTaxRate = amount(options.taxRate, 'taxRate');
  if (defaultTaxRate.greaterThan(1)) {
    throw new InvoiceCalculationError('taxRate must be between 0 and 1');
  }

  const items = itemInputs.map((item, position) => {
    const quantity = amount(item.quantity, 'quantity');
    const unitPrice = amount(item.unitPrice, 'unitPrice');
    if (quantity.isZero()) {
      throw new InvoiceCalculationError('quantity must be greater than zero');
    }
    const grossAmount = quantity.mul(unitPrice).toDecimalPlaces(SCALE, ROUNDING);
    const discountType = item.discountType ?? DiscountType.NONE;
    const discountValue = amount(item.discountValue, 'discountValue');
    const discountAmount = discount(grossAmount, discountType, discountValue, 'Line discount');
    const taxableAmount = grossAmount.minus(discountAmount).toDecimalPlaces(SCALE, ROUNDING);
    const taxRate =
      item.taxRate === undefined ? defaultTaxRate : amount(item.taxRate, 'item taxRate');
    if (taxRate.greaterThan(1)) {
      throw new InvoiceCalculationError('item taxRate must be between 0 and 1');
    }
    return {
      position,
      description: item.description.trim(),
      quantity,
      unitPrice,
      discountType,
      discountValue,
      taxRate,
      grossAmount,
      discountAmount,
      taxableAmount,
      taxAmount: new Decimal(0),
      totalAmount: new Decimal(0),
    };
  });

  const subtotal = items
    .reduce((sum, item) => sum.plus(item.taxableAmount), new Decimal(0))
    .toDecimalPlaces(SCALE, ROUNDING);
  const globalDiscountType = options.globalDiscountType ?? DiscountType.NONE;
  const globalDiscount = discount(
    subtotal,
    globalDiscountType,
    amount(options.globalDiscountValue, 'globalDiscountValue'),
    'Global discount',
  );
  const afterGlobalDiscount = subtotal.minus(globalDiscount).toDecimalPlaces(SCALE, ROUNDING);
  let taxAmount = new Decimal(0);
  let distributedDiscount = new Decimal(0);

  items.forEach((item, index) => {
    const allocatedDiscount =
      index === items.length - 1
        ? globalDiscount.minus(distributedDiscount)
        : subtotal.isZero()
          ? new Decimal(0)
          : globalDiscount
              .mul(item.taxableAmount)
              .div(subtotal)
              .toDecimalPlaces(SCALE, ROUNDING);
    distributedDiscount = distributedDiscount.plus(allocatedDiscount);
    const netTaxable = item.taxableAmount.minus(allocatedDiscount);
    item.taxAmount = netTaxable.mul(item.taxRate).toDecimalPlaces(SCALE, ROUNDING);
    item.totalAmount = netTaxable.plus(item.taxAmount).toDecimalPlaces(SCALE, ROUNDING);
    taxAmount = taxAmount.plus(item.taxAmount);
  });

  taxAmount = taxAmount.toDecimalPlaces(SCALE, ROUNDING);
  const shippingAmount = amount(options.shippingAmount, 'shippingAmount').toDecimalPlaces(
    SCALE,
    ROUNDING,
  );
  const totalAmount = afterGlobalDiscount
    .plus(taxAmount)
    .plus(shippingAmount)
    .toDecimalPlaces(SCALE, ROUNDING);
  const depositPaid = amount(options.depositPaid, 'depositPaid').toDecimalPlaces(
    SCALE,
    ROUNDING,
  );
  if (depositPaid.greaterThan(totalAmount)) {
    throw new InvoiceCalculationError('depositPaid cannot exceed the invoice total');
  }

  return {
    items,
    subtotal,
    globalDiscount,
    taxAmount,
    shippingAmount,
    totalAmount,
    depositPaid,
    balanceDue: totalAmount.minus(depositPaid).toDecimalPlaces(SCALE, ROUNDING),
  };
}
