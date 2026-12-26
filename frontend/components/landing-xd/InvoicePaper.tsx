import QRCode from "qrcode";
import { useId, useSyncExternalStore, type ReactNode } from "react";
import "./landing-xd.css"; // Aclonica and Archivo @font-face
import { shareUrl } from "./shareLink";

/*
 * The five hero invoices in React + Tailwind. Same 400 x 566 coordinates, colours and type as the
 * canvas drawing in engine.ts (front()), so they match it at any width.
 */

export type InvoiceVariant = "sunset" | "indigo" | "lime" | "rose" | "teal" | "gold";

type Props = {
  variant: InvoiceVariant;
  brand?: string;
  client?: string;
  due?: string;
  items?: [description: string, quantity: number, price: number][];
  taxRate?: number;
  currency?: string;
  paid?: boolean;
  logo?: string;
  col?: string; // brand colour, carried along in the QR link
  className?: string;
};

/* Whole literal class names, so Tailwind's scanner sees them. */
const THEMES = {
  sunset: { paper: "fill-(--c-fdf8f1,#fdf8f1)", brand: "fill-white", number: "fill-white", accent: "fill-(--c-cc5530,#cc5530)", stamp: "stroke-(--c-cc5530,#cc5530)", text: "fill-(--c-2b2623,#2b2623)", soft: "fill-(--c-7a6f66,#7a6f66)", band: "fill-(--c-f6e3d8,#f6e3d8)", bandText: "fill-(--c-b4461f,#b4461f)", total: "fill-(--c-2b2623,#2b2623)", totalText: "fill-white", line: "fill-(--c-eadfd2,#eadfd2)", radius: 19, header: 138 },
  indigo: { paper: "fill-(--c-f6f7ff,#f6f7ff)", brand: "fill-white", number: "fill-white", accent: "fill-(--c-2a3b8f,#2a3b8f)", stamp: "stroke-(--c-2a3b8f,#2a3b8f)", text: "fill-(--c-1c2550,#1c2550)", soft: "fill-(--c-646c94,#646c94)", band: "fill-(--c-e6e9fb,#e6e9fb)", bandText: "fill-(--c-2a3b8f,#2a3b8f)", total: "fill-(--c-2a3b8f,#2a3b8f)", totalText: "fill-white", line: "fill-(--c-d9ddf3,#d9ddf3)", radius: 19, header: 128 },
  lime: { paper: "fill-(--c-fafcf2,#fafcf2)", brand: "fill-white", number: "fill-(--c-d3ec77,#d3ec77)", accent: "fill-(--c-56751a,#56751a)", stamp: "stroke-(--c-56751a,#56751a)", text: "fill-(--c-1f2a1f,#1f2a1f)", soft: "fill-(--c-667060,#667060)", band: "fill-(--c-e6f0cc,#e6f0cc)", bandText: "fill-(--c-44600f,#44600f)", total: "fill-(--c-d3ec77,#d3ec77)", totalText: "fill-(--c-1f2a1a,#1f2a1a)", line: "fill-(--c-dfe6cf,#dfe6cf)", radius: 2, header: 142 },
  rose: { paper: "fill-(--c-fff8f6,#fff8f6)", brand: "fill-white", number: "fill-white", accent: "fill-(--c-8f4457,#8f4457)", stamp: "stroke-(--c-8f4457,#8f4457)", text: "fill-(--c-35202a,#35202a)", soft: "fill-(--c-806a72,#806a72)", band: "fill-(--c-f5e4e6,#f5e4e6)", bandText: "fill-(--c-8f4457,#8f4457)", total: "fill-(--c-8f4a5c,#8f4a5c)", totalText: "fill-white", line: "fill-(--c-eedcdd,#eedcdd)", radius: 7, header: 124 },
  teal: { paper: "fill-(--c-f3fcfa,#f3fcfa)", brand: "fill-(--c-1d3a36,#1d3a36)", number: "fill-white", accent: "fill-(--c-1f7a70,#1f7a70)", stamp: "stroke-(--c-1f7a70,#1f7a70)", text: "fill-(--c-1d3a36,#1d3a36)", soft: "fill-(--c-4f7a74,#4f7a74)", band: "fill-(--c-1f5048,#1f5048)", bandText: "fill-white", total: "fill-(--c-1f5048,#1f5048)", totalText: "fill-white", line: "fill-(--c-d3e8e4,#d3e8e4)", radius: 3, header: 134 },
  gold: { paper: "fill-[#fffdf6]", brand: "fill-[#f3d98b]", number: "fill-[#f3d98b]", accent: "fill-[#9a7420]", stamp: "stroke-[#9a7420]", text: "fill-[#231c0c]", soft: "fill-[#7d7052]", band: "fill-[#f7edd0]", bandText: "fill-[#7a5b14]", total: "fill-[#d9b64a]", totalText: "fill-[#17130a]", line: "fill-[#eadfbd]", radius: 6, header: 136 },
} as const;

const BODY = "font-[Archivo,Arial,sans-serif]";
const DISPLAY = "font-[Aclonica,Georgia,serif]";
const END = "[text-anchor:end]";

/* every sheet on the page draws the same few codes, so each is worked out once */
const codes = new Map<string, { size: number; path: string }>();
function qrCode(text: string) {
  let code = codes.get(text);
  if (!code) {
    const { modules } = QRCode.create(text, { errorCorrectionLevel: "L" });
    let path = "";
    for (let y = 0; y < modules.size; y++) {
      for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) path += `M${x} ${y}h1v1h-1z`;
    }
    if (codes.size > 40) codes.clear();
    codes.set(text, (code = { size: modules.size, path }));
  }
  return code;
}
const noSubscribe = () => () => {};

function Art({ variant, h, id }: { variant: InvoiceVariant; h: number; id: string }): ReactNode {
  switch (variant) {
    case "sunset":
      return (
        <>
          <defs>
            <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="400" y2={h}>
              <stop offset="0" style={{ stopColor: "var(--c-f0a861,#f0a861)" }} />
              <stop offset="1" style={{ stopColor: "var(--c-db5f3c,#db5f3c)" }} />
            </linearGradient>
            <radialGradient id={`${id}s`} gradientUnits="userSpaceOnUse" cx="262" cy="96" r="62" fr="4">
              <stop offset="0" style={{ stopColor: "var(--c-fff6d6,#fff6d6)" }} />
              <stop offset=".62" style={{ stopColor: "var(--c-ffd684,#ffd684)" }} />
              <stop offset="1" style={{ stopColor: "var(--c-ffd684,#ffd684)" }} stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="400" height={h} fill={`url(#${id}g)`} />
          <rect width="400" height={h} fill={`url(#${id}s)`} />
          <ellipse cx="200" cy={h + 20} rx="250" ry="44" className="fill-(--c-fdf8f1,#fdf8f1)" />
        </>
      );
    case "indigo":
      return (
        <>
          <defs>
            <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="400" y2={h}>
              <stop offset="0" style={{ stopColor: "var(--c-22337f,#22337f)" }} />
              <stop offset="1" style={{ stopColor: "var(--c-3247ab,#3247ab)" }} />
            </linearGradient>
          </defs>
          <rect width="400" height={h} fill={`url(#${id}g)`} />
          <circle cx="400" cy="0" r="172" className="fill-(--c-4a5cbb,#4a5cbb)" />
          <circle cx="400" cy="0" r="96" className="fill-(--c-6274cf,#6274cf)" />
        </>
      );
    case "lime":
      return (
        <>
          <defs>
            <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="400" y2="0">
              <stop offset="0" style={{ stopColor: "var(--c-d3ec77,#d3ec77)" }} />
              <stop offset="1" style={{ stopColor: "var(--c-97c23e,#97c23e)" }} />
            </linearGradient>
          </defs>
          <rect width="400" height={h} className="fill-(--c-1f2a1f,#1f2a1f)" />
          <path d={`M0 ${h - 32}L400 ${h - 15}V${h}H0Z`} fill={`url(#${id}g)`} />
          <path d="M262 0H400V84Z" className="fill-(--c-2f3d2c,#2f3d2c)" />
        </>
      );
    case "rose":
      return (
        <>
          <rect width="400" height={h} className="fill-(--c-8f4a5c,#8f4a5c)" />
          <circle cx="352" cy="34" r="82" className="fill-(--c-ab6276,#ab6276)" />
          <circle cx="352" cy="34" r="38" className="fill-(--c-c78293,#c78293)" />
        </>
      );
    case "gold":
      return (
        <>
          <rect width="400" height={h} className="fill-[#17130a]" />
          <circle cx="388" cy="6" r="104" className="fill-none stroke-[#d9b64a] stroke-[1.5]" />
          <circle cx="388" cy="6" r="78" className="fill-none stroke-[#d9b64a] stroke-1 opacity-60" />
          <rect y={h - 7} width="400" height="7" className="fill-[#d9b64a]" />
        </>
      );
    case "teal":
      return (
        <>
          <rect width="400" height={h} className="fill-(--c-d6efea,#d6efea)" />
          <path d={`M150 ${h - 26}C210 50 310 62 400 52V${h - 26}Z`} className="fill-(--c-4aa79b,#4aa79b)" />
          <rect y={h - 13} width="400" height="13" className="fill-(--c-2f8c80,#2f8c80)" />
        </>
      );
  }
}

export default function InvoicePaper({
  variant,
  brand = "Northline Studio",
  client = "Harbor & Pine Ltd.",
  due = new Date(Date.now() + 14 * 864e5).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
  items = [
    ["Brand identity design", 1, 1200],
    ["Website layout", 5, 240],
    ["Copywriting", 5, 60],
  ],
  taxRate = 5,
  currency = "USD",
  paid = false,
  logo,
  col,
  className = "",
}: Props) {
  const id = useId();
  const t = THEMES[variant];
  const h = t.header;
  const money = (n: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

  const subtotal = items.reduce((sum, [, q, p]) => sum + q * p, 0);
  const tax = (subtotal * taxRate) / 100;

  const titleY = h - (variant === "sunset" ? 48 : variant === "lime" ? 46 : variant === "teal" ? 34 : 20);
  const tableY = h + 62;
  const rowH = items.length > 4 ? 31 : 37;
  const rowsY = tableY + 24;
  const sumY = rowsY + rowH * items.length + 20;
  const totalY = sumY + 29;

  // the address only exists in the browser, so the server leaves the code out
  const online = useSyncExternalStore(noSubscribe, () => true, () => false);
  const url = online
    ? shareUrl({ v: Math.max(0, ["sunset", "indigo", "lime", "rose", "teal"].indexOf(variant)), b: brand, c: client, cur: currency, tax: taxRate, due, items, col })
    : undefined;
  const code = url ? qrCode(url) : undefined;
  // "Scan to pay" panel: stacked where there is room, side by side under a long list of items
  const pay =
    items.length > 3
      ? { panel: [196, 476, 180, 62], card: [201, 480, 54], title: [315, 497], button: [263, 506, 104] }
      : { panel: [236, 432, 140, 104], card: [277, 451, 56], title: [306, 445], button: [244, 511, 124] };
  // the system takes online payments through Safepay, which handles PKR and USD only (backend safepay.ts)
  const safepay = currency === "PKR" || currency === "USD";
  // the PAID stamp sits in the clear space under the total, smaller under a long list
  const stamp = { y: (totalY + 38 + 544) / 2, scale: items.length > 3 ? 0.3 : 0.4 };

  return (
    <svg
      viewBox="0 0 400 566"
      role="img"
      aria-label={`Invoice from ${brand} to ${client}, total due ${money(subtotal + tax)}`}
      className={`block h-auto w-full ${BODY} ${className}`}
    >
      <defs>
        <clipPath id={`${id}p`}>
          <rect width="400" height="566" rx="6" />
        </clipPath>
        <clipPath id={`${id}h`}>
          <rect width="400" height={h} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}p)`}>
        <rect width="400" height="566" className={t.paper} />
        <g clipPath={`url(#${id}h)`}>
          <Art variant={variant} h={h} id={id} />
        </g>

        {logo && (
          <>
            <rect x="26" y="14" width="42" height="42" rx="9" className="fill-white" />
            <image href={logo} x="26" y="14" width="42" height="42" preserveAspectRatio="xMidYMid meet" style={{ clipPath: "inset(0 round 9px)" }} />
          </>
        )}
        <text x={logo ? 76 : 26} y="44" className={`text-[25px] font-bold ${t.brand}`}>{brand}</text>
        <text x="26" y={titleY} className={`text-[30px] ${DISPLAY} ${t.brand}`}>Invoice</text>
        <text x="374" y={titleY} className={`text-[11px] font-bold ${END} ${t.number}`}>INV-0042</text>

        <text x="26" y={h + 28} className={`text-[10.5px] font-semibold ${t.accent}`}>Billed to</text>
        <text x="374" y={h + 28} className={`text-[10.5px] font-semibold ${END} ${t.accent}`}>Due</text>
        <text x="26" y={h + 45} className={`text-[14px] font-bold ${t.text}`}>{client}</text>
        <text x="374" y={h + 45} className={`text-[14px] font-bold ${END} ${t.text}`}>{due}</text>

        <rect x="26" y={tableY} width="348" height="24" rx="4" className={t.band} />
        <text x="36" y={tableY + 16} className={`text-[10.5px] font-semibold ${t.bandText}`}>Description</text>
        <text x="364" y={tableY + 16} className={`text-[10.5px] font-semibold ${END} ${t.bandText}`}>Amount</text>

        {items.map(([description, q, p], i) => {
          const y = rowsY + rowH * i;
          return (
            <g key={i}>
              <text x="36" y={y + rowH * 0.46} className={`text-[12.5px] font-medium ${t.text}`}>{description}</text>
              <text x="36" y={y + rowH * 0.46 + 12} className={`text-[9.5px] ${t.soft}`}>{q} × {money(p)}</text>
              <text x="364" y={y + rowH * 0.54} className={`text-[12.5px] font-bold ${END} ${t.text}`}>{money(q * p)}</text>
              <rect x="26" y={y + rowH} width="348" height="1" className={t.line} />
            </g>
          );
        })}

        <text x="214" y={sumY} className={`text-[11px] ${t.soft}`}>Subtotal</text>
        <text x="364" y={sumY} className={`text-[11px] font-medium ${END} ${t.soft}`}>{money(subtotal)}</text>
        <text x="214" y={sumY + 17} className={`text-[11px] ${t.soft}`}>Tax ({taxRate}%)</text>
        <text x="364" y={sumY + 17} className={`text-[11px] font-medium ${END} ${t.soft}`}>{money(tax)}</text>

        <rect x="26" y={totalY} width="348" height="38" rx={t.radius} className={t.total} />
        <text x="42" y={totalY + 24} className={`text-[12.5px] font-semibold ${t.totalText}`}>Total due</text>
        <text x="358" y={totalY + 25.5} className={`text-[19px] font-bold ${END} ${t.totalText}`}>{money(subtotal + tax)}</text>

        {paid && (
          <g transform={`translate(112 ${stamp.y}) rotate(-12.6)`}>
            {/* --sa / --ss let the landing page animate the stamp landing */}
            <g className="opacity-(--sa,1) [scale:var(--ss,1)]">
            <g transform={`scale(${stamp.scale}) translate(-190 -95)`}>
            <rect x="14" y="14" width="352" height="162" rx="26" className={`fill-none stroke-[15] ${t.stamp}`} />
            <text x="190" y="137" className={`text-[118px] font-bold [text-anchor:middle] ${t.accent}`}>PAID</text>
            </g>
            </g>
          </g>
        )}

        {code && (
          <>
            {/* scanning, or the button in the PDF, opens this invoice online; taking the payment is not built */}
            <rect x={pay.panel[0]} y={pay.panel[1]} width={pay.panel[2]} height={pay.panel[3]} rx="10" className={t.band} />
            <text x={pay.title[0]} y={pay.title[1]} className={`text-[10.5px] font-bold [text-anchor:middle] ${t.bandText}`}>Scan to Pay</text>
            {[-52, 36].map((dx) => (
              <rect key={dx} x={pay.title[0] + dx} y={pay.title[1] - 4} width="16" height="1" className={`opacity-60 ${t.bandText}`} />
            ))}
            <rect x={pay.card[0]} y={pay.card[1]} width={pay.card[2]} height={pay.card[2]} rx="7" className="fill-white" />
            <path d={code.path} transform={`translate(${pay.card[0] + 4} ${pay.card[1] + 4}) scale(${(pay.card[2] - 8) / code.size})`} shapeRendering="crispEdges" className="fill-black" />
            <g data-pay={url}>
              <rect x={pay.button[0]} y={pay.button[1]} width={pay.button[2]} height="20" rx="6" className={t.total} />
              <g transform={`translate(${pay.button[0] + pay.button[2] / 2 - (safepay ? 45 : 50)} ${pay.button[1] + 6})`}>
                <rect width="11" height="8" rx="1.5" className={t.totalText} />
                <rect y="2" width="11" height="1.6" className={t.total} />
                <rect x="2" y="5.2" width="3.5" height="1.2" className={t.total} />
              </g>
              <text x={pay.button[0] + pay.button[2] / 2 + 8} y={pay.button[1] + 13.5} className={`text-[9.5px] font-semibold [text-anchor:middle] ${t.totalText}`}>{safepay ? "Pay with Safepay" : "Pay by bank transfer"}</text>
            </g>
          </>
        )}

        <text x="26" y="554" className={`text-[8.5px] ${t.soft}`}>Pay within 14 days by bank transfer.</text>
        <text x="374" y="554" className={`text-[8.5px] ${END} ${t.soft}`}>We appreciate your business.</text>
      </g>
    </svg>
  );
}
