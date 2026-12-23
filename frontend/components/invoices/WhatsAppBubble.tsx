import type { ReactNode } from "react";
import InvoiceLinkCard from "./InvoiceLinkCard";

interface WhatsAppBubbleProps {
  senderName: string;
  clientName: string;
  invoiceNumber: string;
  amount: string;
  dueDate: string;
  tagline?: string;
  accentColor?: string | null;
  time: string;
  /** Tighter spacing for places with little height (the send modal). */
  compact?: boolean;
  onOpenPdf?: () => void;
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

function SummaryRow({ icon, label, value, strong, compact }: { icon: ReactNode; label: string; value: string; strong?: boolean; compact?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-3 border-0 border-b border-dashed border-[#8f7752]/45 last:border-b-0 ${compact ? "py-1.5" : "py-2"}`}>
      <span className="flex items-center gap-2.5 text-[#5c554c]">
        <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#e0cba8]/70 text-[#3d2f1c]">{icon}</span>
        {label}
      </span>
      <b className={strong ? "text-[15px] text-[#6e5a38]" : "text-[#1c1916]"}>{value}</b>
    </div>
  );
}

/** The WhatsApp message the client receives, as shown in the send preview (the text itself is built on the server). */
export default function WhatsAppBubble({
  senderName,
  clientName,
  invoiceNumber,
  amount,
  dueDate,
  accentColor,
  time,
  compact = false,
  onOpenPdf,
}: WhatsAppBubbleProps) {
  const card = (
    <InvoiceLinkCard
      businessName={senderName}
      invoiceNumber={invoiceNumber}
      amount={amount}
      dueDate={dueDate}
      accentColor={accentColor}
      light
      compact={compact}
    />
  );

  return (
    <div className={`rounded-2xl rounded-br-sm bg-[#e0cba8] text-[#1c1916] shadow-[0_12px_28px_-16px_rgba(28,25,22,0.35)] ${compact ? "p-2.5" : "p-3"}`}>
      {onOpenPdf ? (
        <button type="button" onClick={onOpenPdf} className="block w-full cursor-pointer border-0 bg-transparent p-0 text-left text-inherit" aria-label="Open invoice PDF">
          {card}
        </button>
      ) : (
        card
      )}

      <div className={`mx-1 text-[13px] leading-5 ${compact ? "mt-2" : "mt-3"}`}>
        <div className="text-[15px] font-bold">Hi {clientName} 👋</div>
        <div>
          Your invoice from <strong>{senderName}</strong> is ready.
        </div>

        <div className={`rounded-xl bg-[#f7f1e4]/80 px-3 ${compact ? "my-2" : "my-3"}`}>
          <SummaryRow
            compact={compact}
            label="Invoice"
            value={invoiceNumber}
            icon={
              <Icon>
                <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
                <path d="M9 8h6M9 12h6" />
              </Icon>
            }
          />
          <SummaryRow
            compact={compact}
            strong
            label="Amount due"
            value={amount}
            icon={
              <Icon>
                <rect x="3" y="6" width="18" height="12" rx="2" />
                <circle cx="12" cy="12" r="2.5" />
                <path d="M6.5 12h.01M17.5 12h.01" />
              </Icon>
            }
          />
          <SummaryRow
            compact={compact}
            label="Due date"
            value={dueDate}
            icon={
              <Icon>
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M3 10h18M8 3v4M16 3v4" />
              </Icon>
            }
          />
        </div>

        <div className="flex items-center gap-2 font-bold">
          <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#f7f1e4] text-[#3d2f1c]">
            <Icon>
              <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
              <path d="M14 3v5h5M9 13h6M9 17h6" />
            </Icon>
          </span>
          View &amp; download your PDF
        </div>
        <div className={`rounded-xl bg-[#f7f1e4] px-3 py-2 font-semibold text-[#6e5a38] underline ${compact ? "mt-1.5" : "mt-2"}`}>
          https://invoicexd.com/public/…?pdf=1
        </div>

        <div className={`border-0 border-t border-solid border-[#8f7752]/35 ${compact ? "mt-2 pt-2" : "mt-3 pt-3"}`}>
          <div className="text-[16px] leading-6 font-bold">Thank you for your business!</div>
        </div>
      </div>
      <div className="mt-1 flex items-center justify-end gap-1 text-[11px] text-[#6e5a38]" suppressHydrationWarning>
        {time}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12l5 5L17 7M12 16l1 1L23 7" />
        </svg>
      </div>
    </div>
  );
}
