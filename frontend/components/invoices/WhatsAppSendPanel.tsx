"use client";

import UserAvatar from "../auth/UserAvatar";
import PhoneCodeSelect, { type PhoneCountry } from "./PhoneCodeSelect";

interface WhatsAppSendPanelProps {
  countries: readonly PhoneCountry[];
  country: string;
  number: string;
  onCountryChange: (iso2: string) => void;
  onNumberChange: (digits: string) => void;
  senderName: string;
  senderPhotoURL?: string;
  clientName: string;
  invoiceNumber: string;
  amount: string;
  dueDate: string;
  onOpenPdf: () => void;
}

export function PhoneNumberField({
  id,
  label,
  countries,
  country,
  number,
  onCountryChange,
  onNumberChange,
}: Pick<WhatsAppSendPanelProps, "countries" | "country" | "number" | "onCountryChange" | "onNumberChange"> & {
  id: string;
  label: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-[12.5px] text-[#9b9287]">
        {label}
      </label>
      <div className="flex gap-3">
        <div className="flex h-12 flex-none rounded-xl border border-solid border-white/10 bg-[#171615] [&>div>button]:rounded-xl! [&>div>button]:border-r-0!">
          <PhoneCodeSelect countries={countries} value={country} onSelect={(next) => onCountryChange(next.iso2)} />
        </div>
        <input
          id={id}
          type="tel"
          inputMode="tel"
          maxLength={15}
          value={number}
          onChange={(event) => onNumberChange(event.target.value.replace(/\D/g, "").slice(0, 15))}
          placeholder="e.g. 415 555 0182"
          className="box-border h-12 w-full min-w-0 rounded-xl border border-solid border-white/10 bg-[#171615] px-4 text-sm text-[#f2ede4] outline-none placeholder:text-[#787168] focus:border-[#d7c5a7]"
        />
      </div>
    </div>
  );
}

export default function WhatsAppSendPanel({
  countries,
  country,
  number,
  onCountryChange,
  onNumberChange,
  senderName,
  senderPhotoURL,
  clientName,
  invoiceNumber,
  amount,
  dueDate,
  onOpenPdf,
}: WhatsAppSendPanelProps) {
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date());

  return (
    <div className="flex flex-col gap-4">
      <PhoneNumberField
        id="whatsapp-number"
        label="WhatsApp number"
        countries={countries}
        country={country}
        number={number}
        onCountryChange={onCountryChange}
        onNumberChange={onNumberChange}
      />

      <div className="rounded-2xl bg-[#101614] p-4">
        <div className="flex items-center gap-3">
          <UserAvatar
            name={senderName}
            photoURL={senderPhotoURL}
            className="flex h-10 w-10 flex-none items-center justify-center rounded-full border border-solid border-white/30 object-cover text-sm font-semibold text-[#f2ede4]"
          />
          <div className="min-w-0">
            <strong className="block text-sm text-[#f2ede4]">{senderName}</strong>
            <span className="block text-xs text-[#7fae9f]">Business account</span>
          </div>
        </div>

        <div className="mt-4 ml-auto w-[85%] min-w-[240px] max-w-full rounded-2xl rounded-br-sm bg-[#075e4c] p-3 text-[#eafff7]">
          <button
            type="button"
            onClick={onOpenPdf}
            className="flex w-full cursor-pointer items-center gap-3 rounded-lg border-0 bg-black/20 px-3 py-2.5 text-left text-inherit"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6M8 13h8M8 17h8" />
            </svg>
            <strong className="min-w-0 flex-1 truncate text-[13px]">{invoiceNumber}.pdf</strong>
            <span className="flex-none text-[11px] text-[#a8d8c9]">PDF</span>
          </button>
          <div className="mx-1 mt-3 text-[13px] leading-5">
            <strong className="block">Invoice {invoiceNumber}</strong>
            <p className="mx-0 mt-2 mb-0">
              Hi {clientName},
              <br />
              Your invoice is ready.
            </p>
            <p className="mx-0 mt-2 mb-0">
              <strong>Amount due:</strong> {amount}
              <br />
              <strong>Due date:</strong> {dueDate}
            </p>
            <p className="mx-0 mt-2 mb-0">
              📄 <strong>Download PDF:</strong>
              <br />
              <span className="text-[#9fe0cc]">Secure invoice link</span>
            </p>
            <p className="mx-0 mt-2 mb-0">
              Thank you,
              <br />
              {senderName}
            </p>
          </div>
          <div className="mt-1.5 text-right text-[11px] text-[#a8d8c9]" suppressHydrationWarning>
            {time} ✓
          </div>
        </div>
      </div>
    </div>
  );
}
