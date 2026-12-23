"use client";

interface EmailSendPanelProps {
  businessName: string;
  tagline: string;
  clientName: string;
  clientEmail: string;
  invoiceNumber: string;
  amount: string;
  dueDate: string;
}

/** Live preview of the email the client receives. Mirrors backend/src/modules/invoices/invoice-email.ts. */
export default function EmailSendPanel({
  businessName,
  tagline,
  clientName,
  clientEmail,
  invoiceNumber,
  amount,
  dueDate,
}: EmailSendPanelProps) {
  const subject = `Invoice ${invoiceNumber} from ${businessName} · ${amount} due ${dueDate}`;
  const row = "flex items-center justify-between border-0 border-b border-solid border-[#d7c5a7] py-2.5";

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl bg-[#f7f3ed] px-4 py-3 text-[12px] leading-5 text-[#5c554c]">
        <div className="truncate"><span className="text-[#6b645c]">To: </span>{clientEmail || "Add a client email"}</div>
        <div className="truncate"><span className="text-[#6b645c]">Subject: </span><span className="text-[#1c1916]">{subject}</span></div>
      </div>

      <div className="overflow-hidden rounded-xl bg-[#f1ece6] pt-7 text-[#1c1916]">
        <div className="px-6 text-[20px] [font-family:var(--font-aclonica),Georgia,serif]">Invoice XD</div>
        <div className="mx-6 mt-3 h-[3px] w-[90px] rounded-full bg-[#b69b73]" />
        <div className="px-6 pt-4">
          <h4 className="m-0 text-[22px] leading-[28px] font-normal [font-family:var(--font-aclonica),Georgia,serif]">
            Invoice from {businessName}
          </h4>
          <p className="mx-0 mt-1.5 mb-0 text-[12px] text-[#5c554c]">Your invoice is ready to view and download.</p>
        </div>
        <div className="px-6 pt-5">
          <h5 className="m-0 text-[18px] leading-[24px] font-normal [font-family:var(--font-aclonica),Georgia,serif]">
            Invoice {invoiceNumber}
          </h5>
          <p className="mx-0 mt-3 mb-0 text-[12.5px] leading-5 text-[#5c554c]">
            Hi {clientName || "there"},
            <br />
            <br />
            Your invoice from {businessName} is ready. Here is a quick summary.
          </p>
        </div>
        <div className="mx-6 mt-4 border-0 border-t border-solid border-[#d7c5a7] text-[12px] text-[#5c554c]">
          <div className={row}><span>Invoice</span><strong className="text-[#1c1916]">{invoiceNumber}</strong></div>
          <div className={row}><span>Due date</span><strong className="text-[#1c1916]">{dueDate}</strong></div>
          <div className={row}><span>Amount due</span><strong className="text-[18px] text-[#957551]">{amount}</strong></div>
        </div>
        <div className="px-6 pt-5">
          <div className="rounded-full bg-[#e0cba8] py-3 text-center text-[13px] font-bold text-[#171615]">
            View &amp; download your PDF
          </div>
          <p className="mx-0 mt-4 mb-0 text-[12px] leading-5 text-[#1c1916]">
            Thank you for your business!
            <br />
            <strong>{businessName}</strong>
            {tagline.trim() ? (
              <>
                <br />
                <em className="text-[#5c554c]">{tagline.trim()}</em>
              </>
            ) : null}
          </p>
        </div>
        <div className="mt-6 bg-[#a8906b] px-4 py-3 text-center text-[9px] leading-4 text-white">
          © 2026 Invoice XD. All rights reserved.
          <br />
          Sent on behalf of {businessName} using Invoice XD
        </div>
      </div>
    </div>
  );
}
