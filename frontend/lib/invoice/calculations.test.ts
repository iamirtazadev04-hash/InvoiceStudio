import { expect, test } from "playwright/test";
import { calculateInvoice } from "./calculations";

test("calculates line, discount, tax, shipping, payment, and balance totals", () => {
  const result = calculateInvoice({
    items: [
      {
        id: "consulting",
        description: "Consulting",
        quantity: "2",
        unitPrice: "100",
        discountType: "PERCENTAGE",
        discountValue: "10",
        taxRate: "0.2",
      },
    ],
    discountType: "FIXED",
    discountValue: "9",
    shippingAmount: "5",
    paidAmount: "20",
  });

  expect(result.items[0]?.totalAmount).toBe(205.2);
  expect(result.subtotal).toBe(180);
  expect(result.discountAmount).toBe(9);
  expect(result.taxAmount).toBe(34.2);
  expect(result.shippingAmount).toBe(5);
  expect(result.totalAmount).toBe(210.2);
  expect(result.paidAmount).toBe(20);
  expect(result.remainingBalance).toBe(190.2);
  expect(result.isValid).toBe(true);
});

test("matches backend HALF_EVEN rounding to four decimal places", () => {
  const tieDown = calculateInvoice({
    items: [
      {
        id: "half-even-down",
        description: "Half-even down",
        quantity: "0.1",
        unitPrice: "1.2345",
      },
    ],
  });
  const tieUp = calculateInvoice({
    items: [
      {
        id: "half-even-up",
        description: "Half-even up",
        quantity: "0.3",
        unitPrice: "0.0005",
      },
    ],
  });

  expect(tieDown.subtotal).toBe(0.1234);
  expect(tieUp.subtotal).toBe(0.0002);
});

test("uses invoice tax when a line has no tax override", () => {
  const result = calculateInvoice({
    items: [
      { id: "one", description: "One", quantity: 1, unitPrice: 10 },
      { id: "two", description: "Two", quantity: 1, unitPrice: 20, taxRate: 0.1 },
    ],
    taxRate: 0.2,
  });

  expect(result.items.map((item) => item.taxAmount)).toEqual([2, 2]);
  expect(result.taxAmount).toBe(4);
  expect(result.totalAmount).toBe(34);
});

test("distributes a global discount proportionally across lines", () => {
  const result = calculateInvoice({
    items: [
      { id: "one", description: "One", quantity: 1, unitPrice: 1, taxRate: 0.1 },
      { id: "two", description: "Two", quantity: 1, unitPrice: 2, taxRate: 0.2 },
    ],
    discountType: "PERCENTAGE",
    discountValue: 10,
  });

  expect(result.subtotal).toBe(3);
  expect(result.discountAmount).toBe(0.3);
  expect(result.taxAmount).toBe(0.45);
  expect(result.totalAmount).toBe(3.15);
});

test("assigns invoice-discount rounding remainder to the final line", () => {
  const result = calculateInvoice({
    items: [
      { id: "one", description: "One", quantity: 1, unitPrice: "0.3333" },
      { id: "two", description: "Two", quantity: 1, unitPrice: "0.3333" },
      { id: "three", description: "Three", quantity: 1, unitPrice: "0.3333" },
    ],
    discountType: "FIXED",
    discountValue: "0.0001",
  });

  expect(result.items.map((item) => item.totalAmount)).toEqual([
    0.3333,
    0.3333,
    0.3332,
  ]);
  expect(result.totalAmount).toBe(0.9998);
});

test("treats blank inputs as zero while safely reporting invalid values", () => {
  const blank = calculateInvoice({
    items: [{ id: "blank", description: "", quantity: "", unitPrice: "" }],
  });
  const invalid = calculateInvoice({
    items: [{ id: "bad", description: "Bad", quantity: "abc", unitPrice: "-4" }],
    taxRate: "1.2",
  });

  expect(blank.totalAmount).toBe(0);
  expect(blank.isValid).toBe(true);
  expect(invalid.totalAmount).toBe(0);
  expect(invalid.isValid).toBe(false);
  expect(invalid.issues.map((issue) => issue.field)).toEqual([
    "taxRate",
    "items.0.quantity",
    "items.0.unitPrice",
  ]);
});

test("reports zero quantities, excess percentages, and overpayments", () => {
  const result = calculateInvoice({
    items: [{ id: "zero", description: "Zero", quantity: "0", unitPrice: 10 }],
    discountType: "PERCENTAGE",
    discountValue: 101,
    paidAmount: 1,
  });

  expect(result.isValid).toBe(false);
  expect(result.remainingBalance).toBe(0);
  expect(result.issues.map((issue) => issue.field)).toEqual([
    "items.0.quantity",
    "discountValue",
    "paidAmount",
  ]);
});
