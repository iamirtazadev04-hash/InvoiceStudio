import { DiscountType } from '@prisma/client';
import { calculateInvoice, InvoiceCalculationError } from './invoice-calculator';

describe('calculateInvoice — extended edge cases', () => {
  // ─── quantity edge cases ──────────────────────────────────────────────────

  it('zero quantity throws InvoiceCalculationError', () => {
    expect(() =>
      calculateInvoice(
        [{ description: 'Item', quantity: 0, unitPrice: 10 }],
        {},
      ),
    ).toThrow(InvoiceCalculationError);
  });

  it('negative quantity throws (non-finite via amount() check)', () => {
    expect(() =>
      calculateInvoice(
        [{ description: 'Item', quantity: -1, unitPrice: 10 }],
        {},
      ),
    ).toThrow(InvoiceCalculationError);
  });

  // ─── taxRate edge cases ───────────────────────────────────────────────────

  it('global taxRate > 1 throws InvoiceCalculationError', () => {
    expect(() =>
      calculateInvoice(
        [{ description: 'Item', quantity: 1, unitPrice: 100 }],
        { taxRate: 1.5 },
      ),
    ).toThrow(InvoiceCalculationError);
  });

  it('item-level taxRate overrides invoice-level taxRate', () => {
    const result = calculateInvoice(
      [
        {
          description: 'Item A',
          quantity: 1,
          unitPrice: 100,
          taxRate: 0.1, // item-level: 10%
        },
      ],
      { taxRate: 0.2 }, // invoice-level: 20% — should be overridden
    );

    // Tax should be 10% of 100 = 10, not 20
    expect(result.taxAmount.toString()).toBe('10');
  });

  // ─── discount edge cases ──────────────────────────────────────────────────

  it('percentage discount > 100% throws InvoiceCalculationError', () => {
    expect(() =>
      calculateInvoice(
        [
          {
            description: 'Item',
            quantity: 1,
            unitPrice: 100,
            discountType: DiscountType.PERCENTAGE,
            discountValue: 101,
          },
        ],
        {},
      ),
    ).toThrow(InvoiceCalculationError);
  });

  it('fixed discount capped at line gross (does not go negative)', () => {
    const result = calculateInvoice(
      [
        {
          description: 'Item',
          quantity: 1,
          unitPrice: 50,
          discountType: DiscountType.FIXED,
          discountValue: 999, // larger than gross
        },
      ],
      {},
    );

    // discountAmount is capped at grossAmount (50), so taxableAmount = 0
    const item = result.items[0]!;
    expect(item.discountAmount.toNumber()).toBe(50);
    expect(item.taxableAmount.toNumber()).toBe(0);
    expect(result.subtotal.toNumber()).toBe(0);
  });

  // ─── shipping ─────────────────────────────────────────────────────────────

  it('shipping is added AFTER tax and is NOT taxed', () => {
    const result = calculateInvoice(
      [{ description: 'Item', quantity: 1, unitPrice: 100, taxRate: 0.1 }],
      { shippingAmount: 20 },
    );

    // subtotal = 100, tax = 10 (10% of 100), shipping = 20
    // total = 100 + 10 + 20 = 130
    expect(result.shippingAmount.toString()).toBe('20');
    expect(result.taxAmount.toString()).toBe('10');
    expect(result.totalAmount.toString()).toBe('130');
  });

  // ─── empty items array ────────────────────────────────────────────────────

  it('empty items array returns subtotal of 0 (calculator allows it)', () => {
    // The DTO has @ArrayMinSize(1) but the calculator itself has no such guard
    const result = calculateInvoice([], {});
    expect(result.subtotal.toNumber()).toBe(0);
    expect(result.totalAmount.toNumber()).toBe(0);
    expect(result.balanceDue.toNumber()).toBe(0);
  });

  // ─── global percentage discount distribution ──────────────────────────────

  it('multiple items with global percentage discount: distributed proportionally', () => {
    const result = calculateInvoice(
      [
        { description: 'A', quantity: 1, unitPrice: 100 },
        { description: 'B', quantity: 1, unitPrice: 100 },
      ],
      {
        globalDiscountType: DiscountType.PERCENTAGE,
        globalDiscountValue: 10, // 10% of subtotal (200) = 20
      },
    );

    // subtotal = 200, globalDiscount = 20
    expect(result.subtotal.toString()).toBe('200');
    expect(result.globalDiscount.toString()).toBe('20');
    // afterGlobalDiscount = 180, no tax, no shipping
    expect(result.totalAmount.toString()).toBe('180');
  });

  // ─── currency has no effect ───────────────────────────────────────────────

  it('currency field on CreateInvoiceDto does not affect calculation (pure numbers)', () => {
    // calculateInvoice takes items + options — no currency param
    // This just confirms the function signature and results are currency-agnostic
    const resultUSD = calculateInvoice(
      [{ description: 'Item', quantity: 2, unitPrice: 50 }],
      { taxRate: 0.05 },
    );
    // If we called it again with the same data the result would be identical
    const resultEUR = calculateInvoice(
      [{ description: 'Item', quantity: 2, unitPrice: 50 }],
      { taxRate: 0.05 },
    );

    expect(resultUSD.totalAmount.toString()).toBe(resultEUR.totalAmount.toString());
    expect(resultUSD.taxAmount.toString()).toBe(resultEUR.taxAmount.toString());
  });

  // ─── half-even (banker's) rounding ───────────────────────────────────────

  it('half-even rounding: 0.5 rounds to 0 for exact half', () => {
    // 0.1 * 1.2345 = 0.12345 → rounds to 0.1234 (half-even: 4 is even, stays 4)
    const result = calculateInvoice(
      [{ description: 'Item', quantity: 0.1, unitPrice: 1.2345 }],
      {},
    );
    expect(result.subtotal.toString()).toBe('0.1234');
  });

  it('half-even rounding rounds 0.12355 to 0.1236 (5 rounds to even: 6 is even)', () => {
    // 0.1 * 1.2355 = 0.12355 → half-even: digit before 5 is 5 (odd), round up → 0.1236
    const result = calculateInvoice(
      [{ description: 'Item', quantity: 0.1, unitPrice: 1.2355 }],
      {},
    );
    expect(result.subtotal.toString()).toBe('0.1236');
  });
});
