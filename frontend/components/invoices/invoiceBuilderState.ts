import type {
  ClientDetails,
  CurrencyCode,
  DiscountType,
  Invoice,
  InvoiceItem,
  SenderDetails,
} from "../../lib/invoice/types";

export interface InvoiceBuilderState {
  invoice: Invoice;
  nextItemId: number;
}

type EditableInvoiceFields = Pick<
  Invoice,
  | "invoiceNumber"
  | "issuedAt"
  | "dueAt"
  | "currency"
  | "taxRate"
  | "discountType"
  | "discountValue"
  | "shippingAmount"
  | "paidAmount"
>;

export type InvoiceBuilderAction =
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

export function createInitialInvoiceBuilderState(): InvoiceBuilderState {
  return {
    invoice: {
      id: "local-draft",
      invoiceNumber: "INV-0001",
      currency: "USD" satisfies CurrencyCode,
      issuedAt: "",
      dueAt: "",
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
    },
    nextItemId: 2,
  };
}

export function invoiceBuilderReducer(
  state: InvoiceBuilderState,
  action: InvoiceBuilderAction,
): InvoiceBuilderState {
  switch (action.type) {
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
