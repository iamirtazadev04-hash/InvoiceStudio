"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  forwardInvoice,
  getPublicLink,
  updateInvoiceStatus,
  type InvoiceSummary,
} from "../../lib/api/invoices";
import { COUNTRIES } from "../../lib/countries";
import { PhoneNumberField } from "./WhatsAppSendPanel";

export type Channel = "email" | "whatsapp" | "sms";
export type SentInvoice = { channel: Channel; link: string };

const CHANNELS: { id: Channel; label: string; icon: ReactNode }[] = [
  { id: "email", label: "Email", icon: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></> },
  { id: "whatsapp", label: "WhatsApp", icon: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /> },
  { id: "sms", label: "SMS", icon: <><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></> },
];

const FIELD =
  "box-border w-full rounded-[14px] border border-solid border-white/10 bg-[#151412] px-[15px] text-sm! text-[#f2ede4] outline-none placeholder:text-[#787168] focus:border-[#dccaa6] [font-family:inherit]";
const LABEL = "mb-2 block text-[12.5px] text-[#9b9287]";
/** Matches PUBLIC_INVOICE_TOKEN_TTL_SECONDS on the server (30 days by default). */
const LINK_DAYS = 30;
const EMAIL_PATTERN = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const FIELD_ERROR = "mt-1.5 block text-[11.5px] text-[#f0a496]";
const INVALID = "border-[#d8897f]!";

type Field = "email" | "subject" | "message" | "phone" | "smsMessage";

function splitPhone(value: string): { country: string; number: string } {
  const saved = value.replace(/[^\d+]/g, "");
  const match = saved.startsWith("+")
    ? COUNTRIES.filter((country) => saved.startsWith(country.dialCode)).sort(
        (a, b) => b.dialCode.length - a.dialCode.length || Number(b.iso2 === "US") - Number(a.iso2 === "US"),
      )[0]
    : undefined;
  return match
    ? { country: match.iso2, number: saved.slice(match.dialCode.length) }
    : { country: "", number: saved.replace(/\D/g, "") };
}

/** Success screen shown after an invoice has been sent. */
export function InvoiceSentModal({
  sent,
  invoiceNumber,
  clientName,
  amount,
  onClose,
}: {
  sent: SentInvoice;
  invoiceNumber: string;
  clientName: string;
  amount: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState<"" | "yes" | "failed">("");
  const channelName = CHANNELS.find((item) => item.id === sent.channel)?.label;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(sent.link);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  }

  const button = "h-11 cursor-pointer rounded-full border-0 bg-[#dccaa6] px-5 text-sm! font-semibold! text-[#2a231a]!";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-md" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="invoice-sent-title"
        onClick={(event) => event.stopPropagation()}
        className="box-border max-h-[94vh] w-full max-w-[520px] overflow-y-auto rounded-[28px] border border-solid border-[#3d372d] bg-[#1e1c19] p-[35px] text-[#f2ede4]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="invoice-sent-title" className="m-0 text-[22px] [font-family:var(--font-aclonica),var(--font-archivo),sans-serif]">
              Invoice sent
            </h2>
            <p className="mx-0 mt-2 mb-0 text-xs text-[#9b9287]">
              {[invoiceNumber, clientName, amount].filter(Boolean).join(" · ")}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-10 w-10 flex-none cursor-pointer items-center justify-center rounded-[14px] border border-solid border-white/10 bg-transparent p-0 text-[#9b9287] hover:text-[#f2ede4]"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div role="status" className="mt-7 text-center">
          <span className="mx-auto flex h-[88px] w-[88px] items-center justify-center rounded-full bg-[#dccaa6] text-[#1e1c19]">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m4 12 5 5L20 6" />
            </svg>
          </span>
          <h3 className="mx-0 mt-3.5 mb-0 text-[22px] [font-family:var(--font-aclonica),var(--font-archivo),sans-serif]">
            Invoice sent
          </h3>
          <p className="mx-0 mt-3 mb-0 text-sm text-[#d8d1c6]">
            {invoiceNumber} delivered to {clientName || "your client"} by {channelName}.
          </p>
          {sent.channel !== "email" ? (
            // The app can only prepare these messages; the user sends them.
            <p className="mx-0 mt-1.5 mb-0 text-xs text-[#9b9287]">Press send in {channelName} if you haven’t yet.</p>
          ) : null}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-5 px-2.5">
          <button type="button" onClick={onClose} className={button}>Done</button>
          <button type="button" onClick={copyLink} className={button}>
            {copied === "yes" ? "Link copied" : copied === "failed" ? "Couldn't copy" : "Copy Link"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SendInvoiceModal({
  invoice,
  senderName,
  amount,
  dueDate,
  onClose,
  onSent,
  initialChannel = "email",
  prepare,
  brandTagline,
}: {
  invoice: Pick<InvoiceSummary, "id" | "invoiceNumber" | "status" | "clientName" | "clientEmail" | "clientPhone">;
  senderName: string;
  amount: string;
  dueDate: string;
  brandTagline?: string;
  onClose: () => void;
  onSent: (invoiceId: string) => void;
  initialChannel?: Channel;
  /** Saves unsaved work first and returns the server invoice id, or nothing if it could not. */
  prepare?: () => Promise<string | undefined>;
}) {
  const firstName = invoice.clientName.trim().split(/\s+/)[0] || "there";
  const [channel, setChannel] = useState<Channel>(initialChannel);
  const [email, setEmail] = useState(invoice.clientEmail ?? "");
  const [subject, setSubject] = useState(`Invoice ${invoice.invoiceNumber} from ${senderName}`);
  const [message, setMessage] = useState(`Hi ${firstName},\n\nYour invoice for ${amount} is ready. It’s due ${dueDate}.`);
  const [smsMessage, setSmsMessage] = useState(`Hi ${firstName}, ${invoice.invoiceNumber} for ${amount} is ready:`);
  const [error, setError] = useState("");
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [time] = useState(() => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date()));
  const [phone, setPhone] = useState(() => splitPhone(invoice.clientPhone ?? ""));
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<SentInvoice | null>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const dial = COUNTRIES.find((country) => country.iso2 === phone.country)?.dialCode.replace(/\D/g, "") ?? "";
  const national = phone.number.replace(/^0+/, "");
  const problems: Partial<Record<Field, string>> = {
    email: !email.trim() ? "Email address is required." : EMAIL_PATTERN.test(email.trim()) ? undefined : "Enter a valid email address.",
    subject: subject.trim() ? undefined : "Subject is required.",
    message: message.trim() ? undefined : "Message is required.",
    smsMessage: smsMessage.trim() ? undefined : "Message is required.",
    // International numbers are at most 15 digits including the country code.
    phone: !dial
      ? "Choose a country code."
      : national.length < 6 || dial.length + national.length > 15
        ? "Enter a valid phone number."
        : undefined,
  };
  const shown = (field: Field) => (touched[field] ? problems[field] : undefined);
  const touch = (field: Field) => setTouched((current) => ({ ...current, [field]: true }));

  async function handleSend() {
    if (busy) return;
    setError("");
    const fields: Field[] = channel === "email"
      ? ["email", "subject", "message"]
      : channel === "sms" ? ["phone", "smsMessage"] : ["phone"];
    setTouched((current) => ({ ...current, ...Object.fromEntries(fields.map((field) => [field, true])) }));
    const invalid = fields.find((field) => problems[field]);
    if (invalid) {
      setError(invalid === "phone" && dial ? "Enter a valid phone number and try again." : problems[invalid]!);
      return;
    }
    const recipient = channel === "email" ? email.trim() : `${dial}${national}`;

    const isDraft = invoice.status === "DRAFT";
    setBusy(true);
    try {
      const invoiceId = prepare ? await prepare() : invoice.id;
      if (!invoiceId) {
        setError("The invoice couldn't be saved. Sign in, choose a client and complete the items.");
        return;
      }
      if (channel === "email") {
        const result = await forwardInvoice(invoiceId, {
          to: recipient,
          subject: subject.trim() || undefined,
          // The server writes its own greeting and appends the invoice link.
          message: message.replace(/^\s*(hi|hello)\b[^\n]*,\s*/i, "").trim() || undefined,
        });
        setSent({ channel, link: `${result.publicUrl}?pdf=1` });
      } else {
        if (isDraft) await updateInvoiceStatus(invoiceId, "SENT");
        const { publicUrl } = await getPublicLink(invoiceId);
        const link = `${publicUrl}?pdf=1`;
        if (channel === "sms") {
          const body = `${smsMessage.trim()} ${link}`;
          // Computers without an SMS app can paste the copied text instead.
          await navigator.clipboard?.writeText(body).catch(() => undefined);
          window.location.href = `sms:+${recipient}?body=${encodeURIComponent(body)}`;
        } else {
          // Same wording as the preview bubble; *text* is WhatsApp's bold syntax.
          const text = encodeURIComponent(
            [
              `Hi ${firstName} 👋`,
              `Your invoice from *${senderName}* is ready.`,
              "",
              `🧾 *Invoice:* ${invoice.invoiceNumber}`,
              `💵 *Amount due:* ${amount}`,
              `📅 *Due date:* ${dueDate}`,
              "",
              "📄 *View & download your PDF:*",
              link,
              "",
              "Thank you for your business!",
              `*${senderName}*`,
              ...(brandTagline?.trim() ? [`_${brandTagline.trim()}_`] : []),
            ].join("\n"),
          );
          const url = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
            ? `https://wa.me/${recipient}?text=${text}`
            : `https://web.whatsapp.com/send?phone=${recipient}&text=${text}`;
          const chat = window.open(url, "_blank");
          if (chat) chat.opener = null;
          else window.location.assign(url);
        }
        setSent({ channel, link });
      }
      if (isDraft) onSent(invoiceId);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not send the invoice.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <InvoiceSentModal
        sent={sent}
        invoiceNumber={invoice.invoiceNumber}
        clientName={invoice.clientName}
        amount={amount}
        onClose={onClose}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="send-invoice-title"
        onClick={(event) => event.stopPropagation()}
        className="box-border max-h-[94vh] w-full max-w-[520px] overflow-y-auto rounded-[28px] border border-solid border-[#3d372d] bg-[#1e1c19] p-[25px] text-[#f2ede4]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="send-invoice-title" className="m-0 text-2xl [font-family:var(--font-aclonica),var(--font-archivo),sans-serif]">
              Send invoice
            </h2>
            <p className="mx-0 mt-2 mb-0 text-xs text-[#9b9287]">
              {[invoice.invoiceNumber, invoice.clientName, amount].filter(Boolean).join(" · ")}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-10 w-10 flex-none cursor-pointer items-center justify-center rounded-[14px] border border-solid border-white/10 bg-transparent p-0 text-[#9b9287] hover:text-[#f2ede4]"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div role="tablist" aria-label="Delivery method" className="mt-[18px] grid grid-cols-3 gap-1 rounded-2xl bg-[#151412] p-1">
          {CHANNELS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={channel === item.id}
              onClick={() => {
                setChannel(item.id);
                setError("");
              }}
              className={`flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border-0 text-[13.5px]! ${
                channel === item.id ? "bg-[#27231e] text-[#f2ede4]" : "bg-transparent text-[#9b9287]"
              }`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                {item.icon}
              </svg>
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-[18px] flex flex-col gap-3.5">
          {error ? (
            <div role="alert" className="flex gap-3 rounded-[14px] bg-[#3a2623] p-3.5 text-sm text-[#f3b8ae]">
              <svg className="flex-none" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 7v6M12 17h.01" />
              </svg>
              <div className="min-w-0">
                <strong className="block">Couldn’t send</strong>
                <span className="mt-0.5 block">{error}</span>
              </div>
            </div>
          ) : null}

          {channel === "email" ? (
            <>
              <label>
                <span className={LABEL}>To</span>
                <input type="email" maxLength={320} autoComplete="email" aria-invalid={Boolean(shown("email"))} value={email} onChange={(event) => { setEmail(event.target.value); setError(""); }} onBlur={() => touch("email")} placeholder="e.g. olivia@rhye.design" className={`${FIELD} h-[46px] ${shown("email") ? INVALID : ""}`} />
                {shown("email") ? <span className={FIELD_ERROR}>{shown("email")}</span> : null}
              </label>
              <label>
                <span className={LABEL}>Subject</span>
                <input type="text" maxLength={200} aria-invalid={Boolean(shown("subject"))} value={subject} onChange={(event) => { setSubject(event.target.value); setError(""); }} onBlur={() => touch("subject")} className={`${FIELD} h-[46px] ${shown("subject") ? INVALID : ""}`} />
                {shown("subject") ? <span className={FIELD_ERROR}>{shown("subject")}</span> : null}
              </label>
              <label>
                <span className={LABEL}>Message</span>
                <textarea rows={3} maxLength={2000} aria-invalid={Boolean(shown("message"))} value={message} onChange={(event) => { setMessage(event.target.value); setError(""); }} onBlur={() => touch("message")} className={`${FIELD} min-h-[92px] resize-none py-3 leading-5 ${shown("message") ? INVALID : ""}`} />
                {shown("message") ? <span className={FIELD_ERROR}>{shown("message")}</span> : null}
              </label>
              <span className="inline-flex w-fit items-center gap-2.5 rounded-full bg-white/[0.04] px-4 py-2 text-xs text-[#d8d1c6]">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                </svg>
                {invoice.invoiceNumber}.pdf <span className="text-[#9b9287]">· PDF link</span>
              </span>
            </>
          ) : (
            <div
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) touch("phone");
              }}
            >
              <PhoneNumberField
                id="send-phone"
                label={channel === "whatsapp" ? "WhatsApp number" : "Mobile number"}
                countries={COUNTRIES}
                country={phone.country}
                number={phone.number}
                onCountryChange={(country) => { setPhone((current) => ({ ...current, country })); setError(""); }}
                onNumberChange={(number) => { setPhone((current) => ({ ...current, number })); setError(""); }}
              />
              {shown("phone") ? <span className={FIELD_ERROR}>{shown("phone")}</span> : null}
            </div>
          )}

          {channel === "whatsapp" ? (
            <div className="rounded-[18px] bg-[#101613] p-4">
              <div className="ml-auto w-[78%] min-w-[240px] max-w-full rounded-[14px] rounded-br-[4px] bg-[#075e4c] p-3 text-[#eafff7]">
                <div className="flex items-center gap-3 rounded-[10px] bg-black/20 px-3 py-2.5">
                  <svg className="flex-none" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <path d="M14 2v6h6M8 13h8M8 17h8" />
                  </svg>
                  <strong className="min-w-0 flex-1 truncate text-[13px]">{invoice.invoiceNumber}.pdf</strong>
                  <span className="flex-none text-[11px] text-[#a8d8c9]">PDF · link</span>
                </div>
                <p className="mx-0 mt-2.5 mb-0 text-[13px] leading-[19px]">
                  Hi {firstName} 👋<br />Your invoice from <strong>{senderName}</strong> is ready.<br /><br />🧾 <strong>Invoice:</strong> {invoice.invoiceNumber}<br />💵 <strong>Amount due:</strong> {amount}<br />📅 <strong>Due date:</strong> {dueDate}<br /><br />Thank you for your business!<br /><strong>{senderName}</strong>{brandTagline?.trim() ? <><br /><em>{brandTagline.trim()}</em></> : null}
                </p>
                <div className="mt-1.5 text-right text-[11px] text-[#a8d8c9]">{time} ✓</div>
              </div>
            </div>
          ) : null}

          {channel === "sms" ? (
            <>
              <label>
                <span className={LABEL}>Message</span>
                <textarea rows={2} maxLength={300} aria-invalid={Boolean(shown("smsMessage"))} value={smsMessage} onChange={(event) => { setSmsMessage(event.target.value); setError(""); }} onBlur={() => touch("smsMessage")} className={`${FIELD} min-h-[72px] resize-none py-3 leading-5 ${shown("smsMessage") ? INVALID : ""}`} />
                {shown("smsMessage") ? <span className={FIELD_ERROR}>{shown("smsMessage")}</span> : null}
              </label>
              <div className="flex justify-between gap-3 text-xs text-[#9b9287]">
                <span>Secure link added automatically</span>
                <span className="flex-none"><strong className="text-[#d8d1c6]">{smsMessage.length}</strong> / 160</span>
              </div>
              <div className="flex items-center gap-4 rounded-[14px] border border-dashed border-white/20 px-4 py-3">
                <svg className="flex-none text-[#dccaa6]" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <rect x="4" y="11" width="16" height="10" rx="2" />
                  <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
                <div className="min-w-0">
                  <strong className="block text-[13px]">{invoice.invoiceNumber}.pdf link</strong>
                  <span className="mt-0.5 block text-[11px] text-[#9b9287]">Opens the invoice · expires in {LINK_DAYS} days</span>
                </div>
              </div>
            </>
          ) : null}
        </div>

        <div className="mt-[18px] flex justify-end gap-2.5">
          <button type="button" onClick={onClose} className="h-11 cursor-pointer rounded-full border border-solid border-white/10 bg-transparent px-5 text-sm! text-[#f2ede4]">
            Cancel
          </button>
          <button type="button" onClick={handleSend} disabled={busy} className="inline-flex h-11 cursor-pointer items-center gap-3 rounded-full border-0 bg-[#dccaa6] px-6 text-sm! font-semibold! text-[#2a231a]! disabled:cursor-wait disabled:opacity-60">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M22 2 15 22l-4-9-9-4z" />
              <path d="M22 2 11 13" />
            </svg>
            {busy ? "Sending…" : "Send invoice"}
          </button>
        </div>
      </div>
    </div>
  );
}
