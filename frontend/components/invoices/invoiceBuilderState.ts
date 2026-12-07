import type {
  ClientDetails,
  CurrencyCode,
  DiscountType,
  Invoice,
  InvoiceItem,
  SenderDetails,
} from "../../lib/invoice/types";
import { getGalleryTemplateAccent, type InvoiceTemplateId } from "../../lib/invoice/theme";

export interface InvoiceBuilderState {
  invoice: Invoice;
  nextItemId: number;
}

type EditableInvoiceFields = Pick<
  Invoice,
  | "invoiceNumber"
  | "poNumber"
  | "issuedAt"
  | "dueAt"
  | "currency"
  | "taxRate"
  | "discountType"
  | "discountValue"
  | "shippingAmount"
  | "paidAmount"
  | "notes"
  | "paymentTerms"
  | "paymentMethod"
  | "theme"
>;

export type InvoiceBuilderAction =
  | { type: "restore"; invoice: Invoice }
  | { type: "invoice.patch"; patch: Partial<EditableInvoiceFields> }
  | { type: "sender.patch"; patch: Partial<SenderDetails> }
  | { type: "client.patch"; patch: Partial<ClientDetails> }
  | {
      type: "item.patch";
      id: string;
      patch: Partial<Pick<InvoiceItem, "description" | "quantity" | "unitPrice">>;
    }
  | { type: "item.add" }
  | { type: "item.remove"; id: string };

export function createInitialInvoiceBuilderState(
  template: InvoiceTemplateId = "classic",
): InvoiceBuilderState {
  const issueDate = new Date();
  const localDate = (date: Date) => {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  };
  const dueDate = new Date(issueDate);
  dueDate.setDate(dueDate.getDate() + 14);

  return {
    invoice: {
      id: "local-draft",
      invoiceNumber: "",
      poNumber: "",
      currency: "USD" satisfies CurrencyCode,
      issuedAt: localDate(issueDate),
      dueAt: localDate(dueDate),
      sender: { name: "", email: "", phone: "", address: "" },
      client: { name: "", email: "", phone: "", address: "" },
      items: [
        {
          id: "item-1",
          description: "",
          quantity: "1",
          unitPrice: "",
        },
      ],
      taxRate: "",
      discountType: "NONE" satisfies DiscountType,
      discountValue: "",
      shippingAmount: "",
      paidAmount: "",
      notes: "",
      paymentTerms: "",
      paymentMethod: "",
      theme: {
        template,
        accentColor: getGalleryTemplateAccent(template) ?? "#185abc",
      },
    },
    nextItemId: 2,
  };
}

export function invoiceBuilderReducer(
  state: InvoiceBuilderState,
  action: InvoiceBuilderAction,
): InvoiceBuilderState {
  switch (action.type) {
    case "restore":
      return {
        invoice: action.invoice,
        nextItemId: Math.max(
          1,
          ...action.invoice.items.map((item) => {
            const match = /^item-(\d+)$/.exec(item.id);
            return match ? Number(match[1]) + 1 : 1;
          }),
        ),
      };
    case "invoice.patch":
      return {
        ...state,
        invoice: { ...state.invoice, ...action.patch },
      };
    case "sender.patch":
      return {
        ...state,
        invoice: {
          ...state.invoice,
          sender: { ...state.invoice.sender, ...action.patch },
        },
      };
    case "client.patch":
      return {
        ...state,
        invoice: {
          ...state.invoice,
          client: { ...state.invoice.client, ...action.patch },
        },
      };
    case "item.patch":
      return {
        ...state,
        invoice: {
          ...state.invoice,
          items: state.invoice.items.map((item) =>
            item.id === action.id ? { ...item, ...action.patch } : item,
          ),
        },
      };
    case "item.add": {
      const id = "item-" + state.nextItemId;
      return {
        invoice: {
          ...state.invoice,
          items: [
            ...state.invoice.items,
            { id, description: "", quantity: "1", unitPrice: "" },
          ],
        },
        nextItemId: state.nextItemId + 1,
      };
    }
    case "item.remove":
      return {
        ...state,
        invoice: {
          ...state.invoice,
          items: state.invoice.items.filter((item) => item.id !== action.id),
        },
      };
  }
}
