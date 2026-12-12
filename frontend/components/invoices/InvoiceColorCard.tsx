"use client";

import {
  BANNER_AREAS,
  DEFAULT_BANNER_COLOR,
  type BannerArea,
  type InvoiceAppearance,
} from "../../lib/invoice/appearance";

const TEXT_COLORS = ["#17171a", "#1f2a44", "#14432f", "#5b1f2a", "#4a3326", "#3b2f63"];
const BANNER_COLORS = ["#1f3a5f", "#14532d", "#7c2d12", "#6b1d3a", "#4c1d95", "#d6c5a7"];
const AREA_LABELS: Record<BannerArea, string> = { header: "Navbar", sidebar: "Sidebar", footer: "Footer" };

function Swatches({
  label,
  colors,
  value,
  onSelect,
}: {
  label: string;
  colors: string[];
  value: string | undefined;
  onSelect: (color: string) => void;
}) {
  const custom = value && !colors.includes(value);
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={`${label} ${color}`}
          aria-pressed={value === color}
          onClick={() => onSelect(color)}
          className={`h-7 w-7 cursor-pointer rounded-full border border-solid border-white/20 p-0 transition-transform hover:scale-110 ${
            value === color ? "ring-2 ring-[#d6c5a7] ring-offset-2 ring-offset-[#211f1c]" : ""
          }`}
          style={{ background: color }}
        />
      ))}
      <label
        className={`relative h-7 w-7 cursor-pointer overflow-hidden rounded-full border border-dashed border-white/40 ${
          custom ? "ring-2 ring-[#d6c5a7] ring-offset-2 ring-offset-[#211f1c]" : ""
        }`}
        title="Custom colour"
        style={{
          background: custom ? value : "conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #6366f1, #ec4899, #ef4444)",
        }}
      >
        <input
          type="color"
          aria-label={`Custom ${label.toLowerCase()}`}
          value={value ?? colors[0]}
          onChange={(event) => onSelect(event.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

export default function InvoiceColorCard({
  value,
  onChange,
  cardClassName,
  headerClassName,
  badgeClassName,
  bare = false,
}: {
  value: InvoiceAppearance;
  onChange: (value: InvoiceAppearance) => void;
  cardClassName: string;
  headerClassName: string;
  badgeClassName: string;
  /** Render only the controls, for use inside another card. */
  bare?: boolean;
}) {
  const areas = value.bannerAreas ?? [];

  function toggleArea(area: BannerArea) {
    const next = BANNER_AREAS.filter((item) => (item === area ? !areas.includes(item) : areas.includes(item)));
    onChange({ ...value, bannerAreas: next, bannerColor: value.bannerColor ?? DEFAULT_BANNER_COLOR });
  }

  return (
    <Wrapper bare={bare} className={cardClassName}>
      {bare ? null : (
        <div className={headerClassName}>
          <h3>Colours</h3>
          <span className={badgeClassName}>Text and banners</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-[#f2ede4]">Text colour</span>
        {value.textColor ? (
          <button
            type="button"
            onClick={() => onChange({ ...value, textColor: undefined })}
            className="cursor-pointer border-0 bg-transparent p-0 text-[12px]! text-[#d6c5a7]! underline-offset-2 hover:underline"
          >
            Reset
          </button>
        ) : null}
      </div>
      <Swatches
        label="Text colour"
        colors={TEXT_COLORS}
        value={value.textColor}
        onSelect={(textColor) => onChange({ ...value, textColor })}
      />

      <span className="mt-1 text-[13px] font-medium text-[#f2ede4]">Coloured banner</span>
      <div className="grid grid-cols-3 gap-2">
        {BANNER_AREAS.map((area) => {
          const active = areas.includes(area);
          return (
            <button
              key={area}
              type="button"
              aria-pressed={active}
              onClick={() => toggleArea(area)}
              className={`cursor-pointer rounded-lg border border-solid px-2 py-2 text-[12.5px]! font-medium! transition-colors ${
                active
                  ? "border-[#d6c5a7] bg-[#d6c5a7] text-[#171615]!"
                  : "border-white/15 bg-transparent text-[#b8aea1]! hover:border-[#d6c5a7]/60 hover:text-[#f2ede4]!"
              }`}
            >
              {AREA_LABELS[area]}
            </button>
          );
        })}
      </div>
      {areas.length > 0 ? (
        <Swatches
          label="Banner colour"
          colors={BANNER_COLORS}
          value={value.bannerColor}
          onSelect={(bannerColor) => onChange({ ...value, bannerColor })}
        />
      ) : null}
    </Wrapper>
  );
}

function Wrapper({ bare, className, children }: { bare: boolean; className: string; children: React.ReactNode }) {
  return bare ? <div className="flex flex-col gap-2.5">{children}</div> : <section className={className}>{children}</section>;
}
