import { expect, test } from "playwright/test";
import { calculateInvoice } from "../../lib/invoice/calculations";
import {
  createInitialInvoiceBuilderState,
  invoiceBuilderReducer,
} from "./invoiceBuilderState";

test("adds, edits, and removes invoice items", () => {
  let state = createInitialInvoiceBuilderState();
  state = invoiceBuilderReducer(state, { type: "item.add" });

  expect(state.invoice.items.map((item) => item.id)).toEqual(["item-1", "item-2"]);

  state = invoiceBuilderReducer(state, {
    type: "item.patch",
    id: "item-2",
    patch: { description: "Design work", quantity: "2", unitPrice: "75.50" },
  });
  expect(state.invoice.items[1]).toMatchObject({
    description: "Design work",
    quantity: "2",
    unitPrice: "75.50",
  });

  state = invoiceBuilderReducer(state, { type: "item.remove", id: "item-1" });
  expect(state.invoice.items.map((item) => item.id)).toEqual(["item-2"]);
});

test("initializes the requested gallery design and accent", () => {
  const state = createInitialInvoiceBuilderState("gallery-banner-sky-blue");

  expect(state.invoice.theme).toMatchObject({
    template: "gallery-banner-sky-blue",
    accentColor: "#2f7fc1",
  });
});

test("restores a guest invoice and continues item numbering", () => {
  let state = createInitialInvoiceBuilderState();
  state = invoiceBuilderReducer(state, { type: "item.add" });
  const savedInvoice = {
    ...state.invoice,
    items: state.invoice.items.map((item) => ({
      ...item,
      description: item.id === "item-2" ? "Saved work" : item.description,
    })),
  };

  state = invoiceBuilderReducer(state, { type: "restore", invoice: savedInvoice });
  state = invoiceBuilderReducer(state, { type: "item.add" });

  expect(state.invoice.items[1]?.description).toBe("Saved work");
  expect(state.invoice.items[2]?.id).toBe("item-3");
});

test("updates sender, client, and invoice fields through typed state actions", () => {
  let state = createInitialInvoiceBuilderState();
  state = invoiceBuilderReducer(state, {
    type: "sender.patch",
    patch: {
      name: "Studio North",
      email: "billing@north.example",
      phone: "+1 555 0123",
      address: "12 North Street",
    },
  });
  state = invoiceBuilderReducer(state, {
    type: "client.patch",
    patch: {
      name: "Taylor Client",
      email: "taylor@example.test",
      phone: "+1 555 0456",
      address: "45 Client Road",
    },
  });
  state = invoiceBuilderReducer(state, {
    type: "invoice.patch",
    patch: {
      invoiceNumber: "INV-2042",
      issuedAt: "2026-11-01",
      dueAt: "2026-11-30",
      currency: "PKR",
      discountType: "PERCENTAGE",
      discountValue: "5",
      taxRate: "0.18",
      shippingAmount: "250",
      paidAmount: "1000",
    },
  });

  expect(state.invoice.sender).toMatchObject({
    name: "Studio North",
    email: "billing@north.example",
    phone: "+1 555 0123",
    address: "12 North Street",
  });
  expect(state.invoice.client).toMatchObject({
    name: "Taylor Client",
    email: "taylor@example.test",
    phone: "+1 555 0456",
    address: "45 Client Road",
  });
  expect(state.invoice).toMatchObject({
    invoiceNumber: "INV-2042",
    issuedAt: "2026-11-01",
    dueAt: "2026-11-30",
    currency: "PKR",
    discountValue: "5",
    taxRate: "0.18",
    shippingAmount: "250",
    paidAmount: "1000",
  });
});

test("feeds edited item and charge values into the shared live calculation engine", () => {
  let state = createInitialInvoiceBuilderState();
  state = invoiceBuilderReducer(state, {
    type: "item.patch",
    id: "item-1",
    patch: { description: "Consulting", quantity: "3", unitPrice: "125" },
  });
  state = invoiceBuilderReducer(state, {
    type: "invoice.patch",
    patch: {
      taxRate: "0.2",
      discountType: "FIXED",
      discountValue: "25",
      shippingAmount: "10",
      paidAmount: "100",
    },
  });

  const totals = calculateInvoice({
    items: state.invoice.items,
    taxRate: state.invoice.taxRate,
    discountType: state.invoice.discountType,
    discountValue: state.invoice.discountValue,
    shippingAmount: state.invoice.shippingAmount,
    paidAmount: state.invoice.paidAmount,
  });

  expect(totals.subtotal).toBe(375);
  expect(totals.discountAmount).toBe(25);
  expect(totals.taxAmount).toBe(70);
  expect(totals.totalAmount).toBe(430);
  expect(totals.remainingBalance).toBe(330);
});
