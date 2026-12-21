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

      <div className="rounded-2xl bg-[#f7f3ed] p-4">
        <span className="block text-[13px] text-[#5c554c]">{senderName}</span>
        <p className="mx-0 mt-3 mb-0 rounded-2xl rounded-bl-sm bg-[#ebe4d8] px-4 py-3 text-[13px] leading-5 break-words text-[#1c1916]">
          {message} <span className="text-[#957551]">[invoice link]</span>
        </p>
        <span className="mt-3 block text-xs text-[#6b645c]">
          {message.length} / 160 characters, plus the invoice link
        </span>
      </div>
    </div>
  );
}
