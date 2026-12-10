"use client";

import type { PhoneCountry } from "./PhoneCodeSelect";
import { PhoneNumberField } from "./WhatsAppSendPanel";

interface SmsSendPanelProps {
  countries: readonly PhoneCountry[];
  country: string;
  number: string;
  onCountryChange: (iso2: string) => void;
  onNumberChange: (digits: string) => void;
  senderName: string;
  message: string;
}

export default function SmsSendPanel({ senderName, message, ...phone }: SmsSendPanelProps) {
  return (
    <div className="flex flex-col gap-4">
      <PhoneNumberField id="sms-number" label="Phone number" {...phone} />

      <div className="rounded-2xl bg-[#121211] p-4">
        <span className="block text-[13px] text-[#b8aea1]">{senderName}</span>
        <p className="mx-0 mt-3 mb-0 rounded-2xl rounded-bl-sm bg-[#2b2b2d] px-4 py-3 text-[13px] leading-5 break-words text-[#f2ede4]">
          {message} <span className="text-[#d7c5a7]">[invoice link]</span>
        </p>
        <span className="mt-3 block text-xs text-[#8f877c]">
          {message.length} / 160 characters, plus the invoice link
        </span>
      </div>
    </div>
  );
}
