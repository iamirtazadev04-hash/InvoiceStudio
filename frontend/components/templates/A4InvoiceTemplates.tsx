"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ShowcaseTemplateId } from "./a4TemplateMeta";

const ITEMS = [
  {
    description: "Brand strategy workshop",
    qty: 1,
    rate: "$500.00",
    amount: "$500.00",
  },
  {
    description: "Visual identity refinements",
    qty: 3,
    rate: "$120.00",
    amount: "$360.00",
  },
] as const;

const A4_WIDTH = 794;
const A4_HEIGHT = 1123;

function A4Sheet({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <article
      className={`relative box-border flex h-[1123px] w-[794px] flex-col overflow-hidden text-left antialiased ${className}`}
    >
      {children}
    </article>
  );
}

export function ClassicA4Template() {
  return (
    <A4Sheet className="bg-white px-[58px] py-[62px] text-[#1c1917] [font-family:var(--font-archivo),system-ui,sans-serif]">
      <header className="flex items-start justify-between border-b-2 border-[#a89578] pb-[26px]">
        <div>
          <h3 className="m-0 text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#171615]">
            Jackson Studio
          </h3>
          <p className="mt-1.5 mb-0 text-[16px] text-[#78716c]">
            Design with purpose.
          </p>
        </div>
        <span className="text-[30px] font-bold tracking-[0.04em] text-[#171615]">
          INVOICE
        </span>
      </header>

      <div className="flex items-start justify-between py-[34px]">
        <div>
          <span className="block text-[12.5px] font-semibold tracking-[0.14em] text-[#78716c] uppercase">
            BILL TO
          </span>
          <strong className="mt-2.5 block text-[22px] font-bold text-[#171615]">
            Olivia Rhye
          </strong>
          <p className="mt-1.5 mb-0 text-[16px] text-[#78716c]">
            olivia@rhye.design
          </p>
        </div>
        <div className="text-right">
          <strong className="block text-[21px] font-bold text-[#171615]">
            INV#13
          </strong>
          <span className="mt-2.5 block text-[15.5px] text-[#78716c]">
            Issued Nov 01, 2026
          </span>
          <span className="mt-1 block text-[15.5px] text-[#78716c]">
            Due Nov 14, 2026
          </span>
        </div>
      </div>

      <div className="mt-2">
        <div className="flex items-center justify-between bg-[#2b1a09] px-6 py-4 text-[13.5px] font-bold tracking-[0.14em] text-white uppercase">
          <span>DESCRIPTION</span>
          <span>AMOUNT</span>
        </div>
        <div className="flex items-center justify-between border-b border-[#e5dfd4] px-6 py-7 text-[18px] text-[#292524]">
          <span>{ITEMS[0].description}</span>
          <span className="font-medium tabular-nums">{ITEMS[0].amount}</span>
        </div>
      </div>

      <div className="flex items-center justify-between border-b border-[#e5dfd4] py-9">
        <span className="text-[24px] font-semibold text-[#171615]">
          Total due
        </span>
        <strong className="text-[38px] font-bold tracking-tight text-[#171615] tabular-nums">
          $500.00
        </strong>
      </div>

      <footer className="mt-auto border-t border-[#e5dfd4] pt-7 text-[15.5px] text-[#78716c]">
        Thank you for trusting Jackson Studio with your brand.
      </footer>
    </A4Sheet>
  );
}

export function MinimalA4Template() {
  return (
    <A4Sheet className="bg-[#f9f6ee] p-[26px] text-[#26221c] [font-family:var(--font-poppins),system-ui,sans-serif]">
      <div className="box-border flex h-full flex-col border border-[#d6c9b2] p-[6px]">
        <div className="box-border flex h-full flex-col border border-[#d6c9b2] px-[46px] py-[44px]">
          <header className="flex flex-col items-center text-center">
            <div className="flex h-[58px] w-[58px] items-center justify-center rounded-full border border-[#c7b79c] text-[17px] font-medium text-[#544a3c] [font-family:var(--font-playfair-display),Georgia,serif]">
              JS
            </div>
            <h3 className="mt-3.5 mb-0 text-[26px] font-normal text-[#221e18] [font-family:var(--font-playfair-display),Georgia,serif]">
              Jackson Studio
            </h3>
            <p className="mt-1 mb-0 text-[10.5px] tracking-[0.26em] text-[#8a7f6d] uppercase">
              DESIGN WITH PURPOSE
            </p>
            <div className="my-5 flex items-center justify-center gap-3">
              <span className="h-px w-20 bg-[#d6c9b2]" />
              <span className="h-2 w-2 rotate-45 border border-[#b69b73]" />
              <span className="h-px w-20 bg-[#d6c9b2]" />
            </div>
          </header>

          <div className="mb-9 text-center">
            <div className="text-[34px] font-normal tracking-[0.22em] text-[#221e18] [font-family:var(--font-playfair-display),Georgia,serif]">
              INVOICE
            </div>
            <div className="mt-1 text-[26px] font-normal text-[#433c32] [font-family:var(--font-playfair-display),Georgia,serif]">
              INV#13
            </div>
          </div>

          <div className="mb-10 flex items-start justify-between text-[15px]">
            <div>
              <span className="block text-[11.5px] font-semibold tracking-[0.18em] text-[#8a7f6d] uppercase">
                BILL TO
              </span>
              <strong className="mt-2 block text-[19px] font-bold text-[#1c1917]">
                Olivia Rhye
              </strong>
              <p className="mt-1 mb-0 leading-relaxed text-[#6b6255]">
                olivia@rhye.design
                <br />
                18 Market Street
                <br />
                San Francisco, CA 94103
              </p>
            </div>
            <div className="text-right">
              <span className="block text-[11.5px] font-semibold tracking-[0.18em] text-[#8a7f6d] uppercase">
                DETAILS
              </span>
              <p className="mt-2 mb-0 leading-relaxed text-[#433c32]">
                Issued Nov 01, 2026
                <br />
                Due Nov 14, 2026
                <br />
                Net 14 days
              </p>
            </div>
          </div>

          <div>
            <div className="grid grid-cols-[1fr_70px_110px_120px] bg-[#22201d] px-4 py-3.5 text-[11.5px] font-semibold tracking-[0.15em] text-[#f9f6ee] uppercase">
              <span>DESCRIPTION</span>
              <span className="text-center">QTY</span>
              <span className="text-right">RATE</span>
              <span className="text-right">AMOUNT</span>
            </div>
            {ITEMS.map((item) => (
              <div
                key={item.description}
                className="grid grid-cols-[1fr_70px_110px_120px] items-center border-b border-[#e3dac8] px-4 py-5 text-[15.5px] text-[#292524]"
              >
                <span>{item.description}</span>
                <span className="text-center tabular-nums">{item.qty}</span>
                <span className="text-right tabular-nums">{item.rate}</span>
                <span className="text-right font-medium tabular-nums">
                  {item.amount}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-auto flex justify-end pt-8">
            <div className="flex items-baseline gap-7 border-[1.5px] border-[#3d372f] bg-[#fcfaf5] px-8 py-4">
              <span className="text-[11.5px] font-semibold tracking-[0.18em] text-[#6b6255] uppercase">
                TOTAL DUE
              </span>
              <strong className="text-[32px] font-semibold text-[#1c1917] tabular-nums [font-family:var(--font-playfair-display),Georgia,serif]">
                $860.00
              </strong>
            </div>
          </div>
        </div>
      </div>
    </A4Sheet>
  );
}

export function BoldA4Template() {
  return (
    <A4Sheet className="bg-white px-[56px] py-[58px] text-[#171615] [font-family:var(--font-archivo),system-ui,sans-serif]">
      <svg
        className="pointer-events-none absolute top-0 right-0 h-[240px] w-[240px]"
        viewBox="0 0 240 240"
        aria-hidden="true"
      >
        <polygon points="88,0 162,0 240,78 240,152" fill="#111111" />
        <polygon points="162,0 240,0 240,78" fill="#d6c5a7" opacity="0.92" />
      </svg>

      <header className="relative z-10 mb-11">
        <div className="text-[18px] font-bold text-[#171615]">
          Jackson Studio
        </div>
        <h3 className="mt-3 mb-0 text-[62px] font-black italic leading-none tracking-[-0.03em] text-[#111111] [font-family:var(--font-archivo-black),sans-serif]">
          INVOICE
        </h3>
        <p className="mt-2.5 mb-0 text-[12px] font-bold tracking-[0.22em] text-[#78716c] uppercase">
          DESIGN WITH PURPOSE
        </p>
      </header>

      <div className="mb-9 grid grid-cols-3 gap-6 border-y border-[#e5e5e5] py-7 text-[15px]">
        <div>
          <span className="block text-[11px] font-bold tracking-[0.16em] text-[#78716c] uppercase">
            BILL TO
          </span>
          <strong className="mt-2 block text-[18px] font-bold text-[#111111]">
            Olivia Rhye
          </strong>
          <p className="mt-1 mb-0 text-[14px] text-[#57534e]">
            olivia@rhye.design
            <br />
            18 Market Street
          </p>
        </div>
        <div>
          <span className="block text-[11px] font-bold tracking-[0.16em] text-[#78716c] uppercase">
            INVOICE NO.
          </span>
          <strong className="mt-2 block text-[18px] font-bold text-[#111111]">
            INV#13
          </strong>
          <p className="mt-1 mb-0 text-[14px] text-[#57534e]">
            Issued Nov 01, 2026
          </p>
        </div>
        <div>
          <span className="block text-[11px] font-bold tracking-[0.16em] text-[#78716c] uppercase">
            DUE
          </span>
          <strong className="mt-2 block text-[18px] font-bold text-[#111111]">
            Nov 14, 2026
          </strong>
          <p className="mt-1 mb-0 text-[14px] text-[#57534e]">Net 14 days</p>
        </div>
      </div>

      <div>
        <div className="grid grid-cols-[1fr_70px_115px_120px] bg-[#111111] px-5 py-4 text-[12px] font-bold tracking-[0.14em] text-white uppercase">
          <span>DESCRIPTION</span>
          <span className="text-center">QTY</span>
          <span className="text-right">RATE</span>
          <span className="text-right">AMOUNT</span>
        </div>
        {ITEMS.map((item) => (
          <div
            key={item.description}
            className="grid grid-cols-[1fr_70px_115px_120px] items-center border-b border-[#ebebeb] px-5 py-5 text-[16px] text-[#171615]"
          >
            <span className="font-medium">{item.description}</span>
            <span className="text-center tabular-nums">{item.qty}</span>
            <span className="text-right tabular-nums">{item.rate}</span>
            <span className="text-right font-semibold tabular-nums">
              {item.amount}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-11 flex items-end justify-between gap-6">
        <div>
          <strong className="block text-[14px] font-bold text-[#111111]">
            Payment
          </strong>
          <p className="mt-1.5 mb-0 text-[14.5px] leading-relaxed text-[#57534e]">
            Bank transfer · Net 14 days
            <br />
            hello@jackson.studio
          </p>
        </div>

        <div className="relative min-w-[290px] overflow-hidden bg-[#111111] px-8 py-6 text-white">
          <span
            aria-hidden="true"
            className="absolute top-0 right-0 h-0 w-0 border-t-[30px] border-l-[30px] border-t-[#d6c5a7] border-l-transparent"
          />
          <span className="block text-[11.5px] font-bold tracking-[0.18em] text-[#b8aea1] uppercase">
            TOTAL DUE
          </span>
          <strong className="mt-1.5 block text-[44px] font-black leading-none tracking-tight text-white tabular-nums [font-family:var(--font-archivo-black),sans-serif]">
            $860.00
          </strong>
        </div>
      </div>

      <footer className="mt-auto border-t border-[#ebebeb] pt-7">
        <strong className="block text-[13.5px] font-bold text-[#171615]">
          Note
        </strong>
        <p className="mt-1 mb-0 text-[14px] text-[#78716c]">
          Thank you for trusting Jackson Studio with your brand.
        </p>
      </footer>
    </A4Sheet>
  );
}

export function StudioA4Template() {
  return (
    <A4Sheet className="bg-[#080807] px-[54px] py-[56px] text-[#f5efe6] [font-family:var(--font-archivo),system-ui,sans-serif]">
      <header className="mb-8">
        <h3 className="m-0 text-[24px] font-bold text-white">Jackson Studio</h3>
        <p className="mt-1 mb-0 text-[11.5px] tracking-[0.22em] text-[#8d8579] uppercase">
          DESIGN WITH PURPOSE
        </p>
      </header>

      <div className="mb-10 rounded-full bg-[#dccab0] px-11 py-7 text-[#141210]">
        <div className="text-[62px] font-black leading-none tracking-[-0.03em] [font-family:var(--font-archivo-black),sans-serif]">
          INVOICE.
        </div>
      </div>

      <div className="mb-8 grid grid-cols-3 gap-6 border-b border-[#dccab0]/15 pb-8 text-[15px]">
        <div>
          <span className="block text-[11px] font-semibold tracking-[0.18em] text-[#8d8579] uppercase">
            BILL TO
          </span>
          <strong className="mt-2 block text-[19px] font-semibold text-white">
            Olivia Rhye
          </strong>
          <p className="mt-1 mb-0 text-[14px] text-[#a79f93]">
            olivia@rhye.design
            <br />
            18 Market Street
          </p>
        </div>
        <div>
          <span className="block text-[11px] font-semibold tracking-[0.18em] text-[#8d8579] uppercase">
            NUMBER
          </span>
          <strong className="mt-2 block text-[19px] font-semibold text-white">
            INV#13
          </strong>
          <p className="mt-1 mb-0 text-[14px] text-[#a79f93]">Nov 01, 2026</p>
        </div>
        <div>
          <span className="block text-[11px] font-semibold tracking-[0.18em] text-[#8d8579] uppercase">
            DUE
          </span>
          <strong className="mt-2 block text-[19px] font-semibold text-white">
            Nov 14, 2026
          </strong>
          <p className="mt-1 mb-0 text-[14px] text-[#a79f93]">Net 14 days</p>
        </div>
      </div>

      <div>
        <div className="grid grid-cols-[1fr_70px_115px_120px] border-b border-[#dccab0]/20 pb-3.5 text-[11.5px] font-semibold tracking-[0.16em] text-[#8d8579] uppercase">
          <span>DESCRIPTION</span>
          <span className="text-center">QTY</span>
          <span className="text-right">RATE</span>
          <span className="text-right">AMOUNT</span>
        </div>
        {ITEMS.map((item) => (
          <div
            key={item.description}
            className="grid grid-cols-[1fr_70px_115px_120px] items-center border-b border-[#dccab0]/12 py-6 text-[16px] text-[#f5efe6]"
          >
            <span>{item.description}</span>
            <span className="text-center text-[#b8aea1] tabular-nums">
              {item.qty}
            </span>
            <span className="text-right text-[#b8aea1] tabular-nums">
              {item.rate}
            </span>
            <span className="text-right font-semibold tabular-nums">
              {item.amount}
            </span>
          </div>
        ))}
      </div>

      <footer className="mt-auto flex justify-end pt-8">
        <div className="rounded-full bg-[#dccab0] px-10 py-5 text-center text-[#141210]">
          <span className="block text-[11px] font-bold tracking-[0.2em] text-[#4f473b] uppercase">
            TOTAL DUE
          </span>
          <strong className="mt-1 block text-[36px] font-black leading-none tracking-tight tabular-nums [font-family:var(--font-archivo-black),sans-serif]">
            $860.00
          </strong>
        </div>
      </footer>
    </A4Sheet>
  );
}

export function EssentialA4Template() {
  return (
    <A4Sheet className="bg-white text-[#1c1917] [font-family:var(--font-ibm-plex-sans),system-ui,sans-serif]">
      <header className="bg-[#161514] px-[50px] pt-[46px] pb-[56px] text-white">
        <div className="text-[16px] font-semibold text-[#d6c5a7]">
          Jackson Studio
        </div>
        <div className="mt-3 flex items-end justify-between gap-6">
          <div>
            <h3 className="m-0 text-[48px] font-bold leading-none tracking-tight text-white">
              INVOICE
            </h3>
            <p className="mt-2.5 mb-0 text-[12.5px] tracking-[0.14em] text-[#a89f91] uppercase">
              INV#13 · DESIGN WITH PURPOSE
            </p>
          </div>
          <div className="text-right">
            <span className="block text-[11.5px] font-semibold tracking-[0.16em] text-[#a89f91] uppercase">
              AMOUNT
            </span>
            <strong className="mt-1 block text-[46px] font-bold leading-none tracking-tight text-white tabular-nums">
              $860.00
            </strong>
            <p className="mt-1.5 mb-0 text-[13.5px] text-[#c7bdb0]">
              Due Nov 14, 2026
            </p>
          </div>
        </div>
      </header>

      <div className="mx-[44px] -mt-[24px] rounded-xl border border-[#e6dfd4] bg-white px-7 py-5 shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
        <div className="flex items-center justify-between text-[13px]">
          <div>
            <span className="block text-[10.5px] font-semibold tracking-[0.14em] text-[#8a7f6d] uppercase">
              ISSUED
            </span>
            <strong className="mt-0.5 block text-[15px] text-[#171615]">
              Nov 01
            </strong>
          </div>
          <div className="text-center">
            <span className="block text-[10.5px] font-semibold tracking-[0.14em] text-[#8a7f6d] uppercase">
              NET 14 DAYS
            </span>
            <strong className="mt-0.5 block text-[14.5px] text-[#9b7f54]">
              Day 9 of 14
            </strong>
          </div>
          <div className="text-right">
            <span className="block text-[10.5px] font-semibold tracking-[0.14em] text-[#8a7f6d] uppercase">
              DUE
            </span>
            <strong className="mt-0.5 block text-[15px] text-[#171615]">
              Nov 14
            </strong>
          </div>
        </div>
        <div className="mt-3.5 h-1.5 w-full rounded-full bg-[#efe9df]">
          <div className="relative h-full w-[64%] rounded-full bg-[#b69b73]">
            <span className="absolute top-1/2 right-0 h-3.5 w-3.5 -translate-y-1/2 rounded-full border-2 border-white bg-[#b69b73] shadow" />
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col px-[44px] pt-[30px] pb-[48px]">
        <div className="mb-8 grid grid-cols-3 gap-4">
          <div className="rounded-xl border border-[#e6dfd4] bg-[#fcfbf9] p-4">
            <span className="block text-[10.5px] font-semibold tracking-[0.16em] text-[#8a7f6d] uppercase">
              BILL TO
            </span>
            <strong className="mt-2 block text-[16px] font-bold text-[#171615]">
              Olivia Rhye
            </strong>
            <p className="mt-1 mb-0 text-[13px] text-[#6b6255]">
              olivia@rhye.design
            </p>
          </div>
          <div className="rounded-xl border border-[#e6dfd4] bg-[#fcfbf9] p-4">
            <span className="block text-[10.5px] font-semibold tracking-[0.16em] text-[#8a7f6d] uppercase">
              ADDRESS
            </span>
            <strong className="mt-2 block text-[16px] font-bold text-[#171615]">
              18 Market Street
            </strong>
            <p className="mt-1 mb-0 text-[13px] text-[#6b6255]">
              San Francisco, CA 94103
            </p>
          </div>
          <div className="rounded-xl border border-[#e6dfd4] bg-[#fcfbf9] p-4">
            <span className="block text-[10.5px] font-semibold tracking-[0.16em] text-[#8a7f6d] uppercase">
              PAYMENT
            </span>
            <strong className="mt-2 block text-[16px] font-bold text-[#171615]">
              Bank transfer
            </strong>
            <p className="mt-1 mb-0 text-[13px] text-[#6b6255]">
              Net 14 days · USD
            </p>
          </div>
        </div>

        <div>
          <div className="grid grid-cols-[1fr_64px_104px_112px] rounded-lg bg-[#161514] px-4 py-3.5 text-[11.5px] font-semibold tracking-[0.14em] text-white uppercase">
            <span>DESCRIPTION</span>
            <span className="text-center">QTY</span>
            <span className="text-right">RATE</span>
            <span className="text-right">AMOUNT</span>
          </div>
          {ITEMS.map((item) => (
            <div
              key={item.description}
              className="grid grid-cols-[1fr_64px_104px_112px] items-center border-b border-[#ece6dc] px-4 py-5 text-[15px] text-[#1c1917]"
            >
              <span className="font-medium">{item.description}</span>
              <span className="text-center tabular-nums">{item.qty}</span>
              <span className="text-right tabular-nums">{item.rate}</span>
              <span className="text-right font-semibold tabular-nums">
                {item.amount}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-auto flex justify-end pt-8">
          <div className="w-[300px] space-y-3 text-[14.5px]">
            <div className="flex justify-between text-[#6b6255]">
              <span>Subtotal</span>
              <span className="tabular-nums">$860.00</span>
            </div>
            <div className="flex justify-between text-[#6b6255]">
              <span>Tax (0%)</span>
              <span className="tabular-nums">$0.00</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[#e6dac4] px-4 py-3.5 text-[18px] font-bold text-[#171615]">
              <span>Total due</span>
              <span className="tabular-nums">$860.00</span>
            </div>
          </div>
        </div>
      </div>
    </A4Sheet>
  );
}

export function ExecutiveA4Template() {
  return (
    <A4Sheet className="bg-white px-[58px] py-[58px] text-[#1c1917] [font-family:var(--font-cormorant-garamond),Georgia,serif]">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-7 left-7 h-16 w-16 border-t-2 border-l-2 border-[#d6c5a7]"
      />

      <header className="border-b border-[#e6dfd4] pb-6 text-center">
        <h3 className="m-0 text-[28px] font-medium italic text-[#292524]">
          Jackson Studio
        </h3>
      </header>

      <div className="flex items-center justify-between py-9">
        <div className="text-[70px] font-normal italic leading-none text-[#1c1917]">
          Invoice
        </div>
        <div className="flex h-[96px] w-[96px] items-center justify-center rounded-full border border-[#b8736a]/55 p-1.5">
          <div className="flex h-full w-full flex-col items-center justify-center rounded-full border border-dashed border-[#b8736a]/70 text-center [font-family:var(--font-poppins),sans-serif]">
            <span className="text-[7.5px] font-semibold tracking-[0.2em] text-[#9b5b52]">
              JACKSON
            </span>
            <strong className="my-0.5 text-[20px] font-semibold leading-none text-[#8c4f47] [font-family:var(--font-playfair-display),Georgia,serif]">
              JS
            </strong>
            <span className="text-[7.5px] font-semibold tracking-[0.2em] text-[#9b5b52]">
              STUDIO
            </span>
          </div>
        </div>
      </div>

      <div className="mb-10 grid grid-cols-3 gap-6 border-y border-[#e6dfd4] py-7 [font-family:var(--font-source-sans-3),system-ui,sans-serif]">
        <div>
          <span className="block text-[11px] font-semibold tracking-[0.18em] text-[#8a7f6d] uppercase">
            BILLED TO
          </span>
          <strong className="mt-2 block text-[18px] font-semibold text-[#1c1917]">
            Olivia Rhye
          </strong>
          <p className="mt-1 mb-0 text-[14px] text-[#6b6255]">
            olivia@rhye.design
            <br />
            18 Market Street, San Francisco
          </p>
        </div>
        <div>
          <span className="block text-[11px] font-semibold tracking-[0.18em] text-[#8a7f6d] uppercase">
            ISSUED
          </span>
          <strong className="mt-2 block text-[18px] font-semibold text-[#1c1917]">
            Nov 01, 2026
          </strong>
          <p className="mt-1 mb-0 text-[14px] text-[#6b6255]">INV#13</p>
        </div>
        <div>
          <span className="block text-[11px] font-semibold tracking-[0.18em] text-[#8a7f6d] uppercase">
            DUE DATE
          </span>
          <strong className="mt-2 block text-[18px] font-semibold text-[#1c1917]">
            Nov 14, 2026
          </strong>
          <p className="mt-1 mb-0 text-[14px] text-[#6b6255]">Net 14 days</p>
        </div>
      </div>

      <div className="space-y-7 py-2 [font-family:var(--font-source-sans-3),system-ui,sans-serif]">
        {ITEMS.map((item) => (
          <div key={item.description} className="flex items-baseline text-[16.5px]">
            <span className="font-medium text-[#1c1917]">
              {item.description}
            </span>
            <span className="ml-3 text-[14.5px] text-[#78716c] tabular-nums">
              {item.qty} × {item.rate}
            </span>
            <span
              aria-hidden="true"
              className="mx-3 flex-1 border-b border-dotted border-[#cfc7ba]"
            />
            <strong className="font-semibold text-[#1c1917] tabular-nums">
              {item.amount}
            </strong>
          </div>
        ))}
      </div>

      <footer className="mt-auto border-t border-[#e6dfd4] pt-10 pb-4 text-center">
        <span className="block text-[12px] font-semibold tracking-[0.22em] text-[#78716c] uppercase [font-family:var(--font-poppins),sans-serif]">
          TOTAL DUE
        </span>
        <strong className="mt-2.5 block text-[58px] font-normal leading-none text-[#1c1917] tabular-nums">
          $860.00
        </strong>
      </footer>
    </A4Sheet>
  );
}

const TEMPLATE_COMPONENTS: Record<ShowcaseTemplateId, () => ReactNode> = {
  classic: ClassicA4Template,
  minimal: MinimalA4Template,
  bold: BoldA4Template,
  studio: StudioA4Template,
  essential: EssentialA4Template,
  executive: ExecutiveA4Template,
};

export function A4TemplatePreview({
  templateId,
  className = "",
}: {
  templateId: ShowcaseTemplateId;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(200 / A4_WIDTH);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const width = el.getBoundingClientRect().width;
      if (width > 0) setScale(width / A4_WIDTH);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const TemplateComponent = TEMPLATE_COMPONENTS[templateId];

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`relative aspect-[210/297] w-full overflow-hidden ${className}`}
    >
      <div
        className="origin-top-left"
        style={{
          width: A4_WIDTH,
          height: A4_HEIGHT,
          transform: `scale(${scale})`,
        }}
      >
        <TemplateComponent />
      </div>
    </div>
  );
}
