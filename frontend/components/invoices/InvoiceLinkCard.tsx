import { previewAccent } from "../../lib/invoice/publicShare";

/** The card WhatsApp shows under the invoice link. Mirrors app/public/[token]/opengraph-image.tsx. */
export default function InvoiceLinkCard({
  businessName,
  invoiceNumber,
  amount,
  dueDate,
  accentColor,
}: {
  businessName: string;
  invoiceNumber: string;
  amount: string;
  dueDate: string;
  accentColor?: string | null;
}) {
  const accent = previewAccent(accentColor);
  return (
    <div className="overflow-hidden rounded-lg bg-black/20">
      <div
        className="flex flex-col justify-between gap-3 bg-[#f8fafc] p-3 text-[#0f172a]"
        style={{ borderLeft: `6px solid ${accent}` }}
      >
        <div>
          <div className="text-[8px] tracking-[0.2em] text-[#64748b] uppercase">Invoice</div>
          <div className="truncate text-[18px] leading-6 font-bold">{invoiceNumber}</div>
          <div className="truncate text-[11px] text-[#334155]">from {businessName}</div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full px-3 py-1 text-[12px] font-bold text-white" style={{ background: accent }}>
            {amount}
          </span>
          <span className="text-[10px] text-[#475569]">Due {dueDate}</span>
        </div>
      </div>
      <div className="px-3 py-2">
        <strong className="block truncate text-[12px] leading-4">
          Invoice {invoiceNumber} from {businessName}
        </strong>
        <span className="block truncate text-[11px] leading-4 text-[#a8d8c9]">
          {amount} due {dueDate}. Tap to view and download your invoice.
        </span>
        <span className="block text-[10.5px] leading-4 text-[#a8d8c9]">invoicexd.com</span>
      </div>
    </div>
  );
}
