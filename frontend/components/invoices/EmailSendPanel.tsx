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
  const row = "flex items-center justify-between border-0 border-b border-solid border-[#2b2722] py-2.5";

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl bg-[#121211] px-4 py-3 text-[12px] leading-5 text-[#b8aea1]">
        <div className="truncate"><span className="text-[#8f877c]">To: </span>{clientEmail || "Add a client email"}</div>
        <div className="truncate"><span className="text-[#8f877c]">Subject: </span><span className="text-[#f2ede4]">{subject}</span></div>
      </div>

      <div className="overflow-hidden rounded-xl bg-[#171615] pt-7 text-white">
        <div className="px-6 text-[20px] [font-family:var(--font-aclonica),Georgia,serif]">Invoice XD</div>
        <div className="mx-6 mt-3 h-[3px] w-[90px] rounded-full bg-[#b69b73]" />
        <div className="px-6 pt-4">
          <h4 className="m-0 text-[22px] leading-[28px] font-normal [font-family:var(--font-aclonica),Georgia,serif]">
            Invoice from {businessName}
          </h4>
          <p className="mx-0 mt-1.5 mb-0 text-[12px] text-[#b8aea1]">Your invoice is ready to view and download.</p>
        </div>
        <div className="px-6 pt-5">
          <h5 className="m-0 text-[18px] leading-[24px] font-normal [font-family:var(--font-aclonica),Georgia,serif]">
            Invoice {invoiceNumber}
          </h5>
          <p className="mx-0 mt-3 mb-0 text-[12.5px] leading-5 text-[#b8aea1]">
            Hi {clientName || "there"},
            <br />
            <br />
            Your invoice from {businessName} is ready. Here is a quick summary.
          </p>
        </div>
        <div className="mx-6 mt-4 border-0 border-t border-solid border-[#2b2722] text-[12px] text-[#b8aea1]">
          <div className={row}><span>Invoice</span><strong className="text-white">{invoiceNumber}</strong></div>
          <div className={row}><span>Due date</span><strong className="text-white">{dueDate}</strong></div>
          <div className={row}><span>Amount due</span><strong className="text-[18px] text-[#d6c5a7]">{amount}</strong></div>
        </div>
        <div className="px-6 pt-5">
          <div className="rounded-full bg-[#d6c5a7] py-3 text-center text-[13px] font-bold text-[#171615]">
            View &amp; download your PDF
          </div>
          <p className="mx-0 mt-4 mb-0 text-[12px] leading-5 text-white">
            Thank you for your business!
            <br />
            <strong>{businessName}</strong>
            {tagline.trim() ? (
              <>
                <br />
                <em className="text-[#b8aea1]">{tagline.trim()}</em>
              </>
            ) : null}
          </p>
        </div>
        <div className="mt-6 bg-[#d6c5a7] px-4 py-3 text-center text-[9px] leading-4 text-[#171615]">
          © 2026 Invoice XD. All rights reserved.
          <br />
          Sent on behalf of {businessName} using Invoice XD
        </div>
      </div>
    </div>
  );
}
