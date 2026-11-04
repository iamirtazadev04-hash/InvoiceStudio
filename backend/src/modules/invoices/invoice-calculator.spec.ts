import { DiscountType } from '@prisma/client';
import {
  calculateInvoice,
  InvoiceCalculationError,
} from './invoice-calculator';

describe('calculateInvoice', () => {
  it('calculates line discounts, global discounts, tax, shipping and deposits with decimal arithmetic', () => {
    const result = calculateInvoice(
      [
        {
          description: 'Consulting',
          quantity: 1,
          unitPrice: 100,
          discountType: DiscountType.PERCENTAGE,
          discountValue: 10,
          taxRate: 0.2,
        },
      ],
      {
        globalDiscountType: DiscountType.FIXED,
        globalDiscountValue: 9,
        shippingAmount: 5,
        depositPaid: 20,
      },
    );

    expect(result.subtotal.toString()).toBe('90');
    expect(result.globalDiscount.toString()).toBe('9');
    expect(result.taxAmount.toString()).toBe('16.2');
    expect(result.totalAmount.toString()).toBe('102.2');
    expect(result.balanceDue.toString()).toBe('82.2');
  });

  it('uses half-even rounding for monetary calculations', () => {
    const result = calculateInvoice(
      [{ description: 'Item', quantity: 0.1, unitPrice: 1.2345 }],
      {},
    );

    expect(result.subtotal.toString()).toBe('0.1234');
  });

  it('rejects deposits exceeding the invoice total', () => {
    expect(() =>
      calculateInvoice([{ description: 'Item', quantity: 1, unitPrice: 10 }], {
        depositPaid: 11,
      }),
    ).toThrow(InvoiceCalculationError);
  });
});
