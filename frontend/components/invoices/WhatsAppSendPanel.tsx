"use client";

import UserAvatar from "../auth/UserAvatar";
import WhatsAppBubble from "./WhatsAppBubble";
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
  tagline?: string;
  accentColor?: string;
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
      <label htmlFor={id} className="mb-2 block text-[12.5px] text-[#6b645c]">
        {label}
      </label>
      <div className="flex gap-3">
        <div className="flex h-12 flex-none rounded-xl border border-solid border-[#d7c5a7] bg-[#f1ece6] [&>div>button]:rounded-xl! [&>div>button]:border-r-0!">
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
          className="box-border h-12 w-full min-w-0 rounded-xl border border-solid border-[#d7c5a7] bg-[#f1ece6] px-4 text-sm text-[#1c1916] outline-none placeholder:text-[#6b645c] focus:border-[#a8906b]"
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
  tagline,
  accentColor,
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

      <div className="rounded-2xl bg-[#f1ece6] p-4">
        <div className="flex items-center gap-3">
          <UserAvatar
            name={senderName}
            photoURL={senderPhotoURL}
            className="flex h-10 w-10 flex-none items-center justify-center rounded-full border border-solid border-[#a8906b]/40 object-cover text-sm font-semibold text-[#1c1916]"
          />
          <div className="min-w-0">
            <strong className="block text-sm text-[#1c1916]">{senderName}</strong>
            <span className="block text-xs text-[#8a8176]">Business account</span>
          </div>
        </div>

        <div className="mt-4 ml-auto w-[90%] min-w-[240px] max-w-full">
          <WhatsAppBubble
            senderName={senderName}
            clientName={clientName}
            invoiceNumber={invoiceNumber}
            amount={amount}
            dueDate={dueDate}
            tagline={tagline}
            accentColor={accentColor}
            time={time}
            onOpenPdf={onOpenPdf}
          />
        </div>
      </div>
    </div>
  );
}
