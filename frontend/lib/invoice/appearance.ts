export const BANNER_AREAS = ["header", "sidebar", "footer"] as const;
export type BannerArea = (typeof BANNER_AREAS)[number];

/** Optional colour overrides chosen per invoice. Absent means "as the template designed it". */
export interface InvoiceAppearance {
  textColor?: string;
  bannerColor?: string;
  bannerAreas?: BannerArea[];
}

export const DEFAULT_BANNER_COLOR = "#1f3a5f";

const HEX = /^#[0-9a-f]{6}$/i;

/** Keeps only well-formed values; returns undefined when nothing is customised. */
export function parseAppearance(value: unknown): InvoiceAppearance | undefined {
  if (!value || typeof value !== "object") return undefined;
  const source = value as Record<string, unknown>;
  const result: InvoiceAppearance = {};
  if (typeof source.textColor === "string" && HEX.test(source.textColor)) result.textColor = source.textColor;
  const areas = Array.isArray(source.bannerAreas)
    ? BANNER_AREAS.filter((area) => (source.bannerAreas as unknown[]).includes(area))
    : [];
  if (areas.length > 0) {
    result.bannerAreas = areas;
    result.bannerColor =
      typeof source.bannerColor === "string" && HEX.test(source.bannerColor) ? source.bannerColor : DEFAULT_BANNER_COLOR;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

/** White or near-black, whichever reads better on the given background. */
export function readableOn(background: string): string {
  const channel = (offset: number) => {
    const value = parseInt(background.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  return luminance > 0.179 ? "#17171a" : "#ffffff";
}
