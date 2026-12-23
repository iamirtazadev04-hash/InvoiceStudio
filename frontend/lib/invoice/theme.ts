import type { CSSProperties } from "react";

export type InvoiceFontPresetId =
  | "studio"
  | "minimal"
  | "bold"
  | "essential"
  | "editorial"
  | "technical"
  | "classic"
  | "friendly"
  | `sys-${string}`;

export type InvoiceTemplateId =
  | "classic"
  | "minimal"
  | "bold"
  | "studio"
  | "essential"
  | "executive"
  | "minimal-blue-geometric"
  | "classic-black"
  | "classic-forest-green"
  | "classic-purple"
  | "minimal-beige"
  | "modern-blue"
  | "classic-blue"
  | "azure-dark"
  | "teal-yellow"
  | "floral-purple"
  | "artistic-purple"
  | "modern-teal"
  | "gallery-classic-forest-green"
  | "gallery-classic-sky-blue"
  | "gallery-classic-charcoal"
  | "gallery-classic-royal-purple"
  | "gallery-classic-brick-red"
  | "gallery-classic-sand"
  | "gallery-classic-deep-teal"
  | "gallery-classic-apricot"
  | "gallery-banner-forest-green"
  | "gallery-banner-sky-blue"
  | "gallery-banner-charcoal"
  | "gallery-banner-royal-purple"
  | "gallery-banner-brick-red"
  | "gallery-banner-sand"
  | "gallery-banner-deep-teal"
  | "gallery-banner-apricot"
  | "gallery-side-forest-green"
  | "gallery-side-sky-blue"
  | "gallery-side-charcoal"
  | "gallery-side-royal-purple"
  | "gallery-side-brick-red"
  | "gallery-side-sand"
  | "gallery-side-deep-teal"
  | "gallery-side-apricot"
  | "gallery-min-forest-green"
  | "gallery-min-sky-blue"
  | "gallery-min-charcoal"
  | "gallery-min-royal-purple"
  | "gallery-min-brick-red"
  | "gallery-min-sand"
  | "gallery-min-deep-teal"
  | "gallery-min-apricot"
  | "gallery-ochre-ledger"
  | "gallery-indigo-architect"
  | "gallery-blueprint-professional"
  | "gallery-rose-modern"
  | "gallery-lime-geometric"
  | "gallery-teal-horizon"
  | "gallery-violet-split"
  | "gallery-midnight-tech"
  | "gallery-sunset-editorial"
  | "gallery-beige-editorial"
  | "gallery-terracotta-creative"
  | "gallery-forest-corporate"
  | "gallery-charcoal-executive"
  | "gallery-blue-modern";

export type InvoiceThemeVariable =
  | "--invoice-page-bg"
  | "--invoice-text-ink"
  | "--invoice-accent"
  | "--invoice-accent-block-ink"
  | "--invoice-accent-soft"
  | "--invoice-accent-line"
  | "--invoice-display"
  | "--invoice-body"
  | "--invoice-mono";

export type InvoiceThemeStyle = CSSProperties &
  Record<InvoiceThemeVariable, string>;

export interface InvoiceThemeSelection {
  template?: string | null;
  fontPreset?: string | null;
  accentColor?: string | null;
}

export interface InvoiceFontPreset {
  id: InvoiceFontPresetId;
  label: string;
  accent: string;
  fonts: {
    display: string;
    body: string;
    mono: string;
  };
}

export interface ResolvedInvoiceTheme {
  presetId: InvoiceFontPresetId;
  presetLabel: string;
  fonts: InvoiceFontPreset["fonts"];
  pageBackground: string;
  textInk: string;
  accent: string;
  accentBlockInk: string;
  accentSoft: string;
  accentLine: string;
}

export const LEGACY_INVOICE_ACCENT = "#F7F2E9";
export const DEFAULT_INVOICE_FONT_PRESET: InvoiceFontPresetId = "studio";

export const TEMPLATE_FONT_PRESETS: Record<
  InvoiceTemplateId,
  InvoiceFontPresetId
> = {
  classic: "studio",
  minimal: "editorial",
  bold: "bold",
  studio: "studio",
  essential: "essential",
  executive: "editorial",
  "minimal-blue-geometric": "technical",
  "classic-black": "classic",
  "classic-forest-green": "classic",
  "classic-purple": "classic",
  "minimal-beige": "editorial",
  "modern-blue": "minimal",
  "classic-blue": "classic",
  "azure-dark": "technical",
  "teal-yellow": "friendly",
  "floral-purple": "editorial",
  "artistic-purple": "studio",
  "modern-teal": "technical",
  "gallery-classic-forest-green": "classic",
  "gallery-classic-sky-blue": "technical",
  "gallery-classic-charcoal": "classic",
  "gallery-classic-royal-purple": "classic",
  "gallery-classic-brick-red": "bold",
  "gallery-classic-sand": "editorial",
  "gallery-classic-deep-teal": "technical",
  "gallery-classic-apricot": "friendly",
  "gallery-banner-forest-green": "studio",
  "gallery-banner-sky-blue": "technical",
  "gallery-banner-charcoal": "studio",
  "gallery-banner-royal-purple": "studio",
  "gallery-banner-brick-red": "bold",
  "gallery-banner-sand": "friendly",
  "gallery-banner-deep-teal": "technical",
  "gallery-banner-apricot": "friendly",
  "gallery-side-forest-green": "minimal",
  "gallery-side-sky-blue": "minimal",
  "gallery-side-charcoal": "minimal",
  "gallery-side-royal-purple": "minimal",
  "gallery-side-brick-red": "minimal",
  "gallery-side-sand": "minimal",
  "gallery-side-deep-teal": "minimal",
  "gallery-side-apricot": "minimal",
  "gallery-min-forest-green": "editorial",
  "gallery-min-sky-blue": "minimal",
  "gallery-min-charcoal": "classic",
  "gallery-min-royal-purple": "editorial",
  "gallery-min-brick-red": "bold",
  "gallery-min-sand": "editorial",
  "gallery-min-deep-teal": "technical",
  "gallery-min-apricot": "friendly",
  "gallery-ochre-ledger": "studio",
  "gallery-indigo-architect": "studio",
  "gallery-blueprint-professional": "studio",
  "gallery-rose-modern": "studio",
  "gallery-lime-geometric": "studio",
  "gallery-teal-horizon": "studio",
  "gallery-violet-split": "studio",
  "gallery-midnight-tech": "studio",
  "gallery-sunset-editorial": "studio",
  "gallery-beige-editorial": "studio",
  "gallery-terracotta-creative": "studio",
  "gallery-forest-corporate": "studio",
  "gallery-charcoal-executive": "studio",
  "gallery-blue-modern": "studio",
};

const GALLERY_TEMPLATE_ACCENTS = {
  "forest-green": "#1f5a3d",
  "sky-blue": "#2f7fc1",
  charcoal: "#262626",
  "royal-purple": "#5b3fa0",
  "brick-red": "#b3322f",
  sand: "#8a6a3b",
  "deep-teal": "#0f7f7a",
  apricot: "#d1601f",
} as const;

const FIXED_GALLERY_TEMPLATE_ACCENTS: Record<string, string> = {
  "gallery-ochre-ledger": "#a8803e",
  "gallery-indigo-architect": "#2a3f94",
  "gallery-blueprint-professional": "#2c4a6e",
  "gallery-rose-modern": "#8e4a5c",
  "gallery-lime-geometric": "#9bc23f",
  "gallery-teal-horizon": "#4aa89c",
  "gallery-violet-split": "#6a4fb8",
  "gallery-midnight-tech": "#3dd6c0",
  "gallery-sunset-editorial": "#d9633f",
  "gallery-beige-editorial": "#8b6f3e",
  "gallery-terracotta-creative": "#b85c41",
  "gallery-forest-corporate": "#1b4d3e",
  "gallery-charcoal-executive": "#131c33",
  "gallery-blue-modern": "#2f6fff",
};

type GalleryThemeSlug = keyof typeof GALLERY_TEMPLATE_ACCENTS;

function isGalleryThemeSlug(value: string): value is GalleryThemeSlug {
  return Object.prototype.hasOwnProperty.call(GALLERY_TEMPLATE_ACCENTS, value);
}

export function getGalleryTemplateAccent(
  template: string | null | undefined,
): string | undefined {
  if (!template) return undefined;
  if (Object.prototype.hasOwnProperty.call(FIXED_GALLERY_TEMPLATE_ACCENTS, template)) {
    return FIXED_GALLERY_TEMPLATE_ACCENTS[template];
  }
  const match = /^gallery-(?:classic|banner|side|min)-(.+)$/.exec(template);
  if (!match || !isGalleryThemeSlug(match[1])) return undefined;
  return GALLERY_TEMPLATE_ACCENTS[match[1]];
}

export function getInvoiceTemplateBaseLayout(
  template: InvoiceTemplateId,
): InvoiceTemplateId {
  if (template.startsWith("gallery-banner-")) return "studio";
  if (template.startsWith("gallery-side-")) return "minimal";
  if (template.startsWith("gallery-min-")) return "executive";
  if (template.startsWith("gallery-classic-")) return "classic";
  if (/^gallery-(?:ochre|indigo|blueprint|rose|lime|teal|violet|midnight|sunset|beige|terracotta|forest|charcoal|blue)-/.test(template)) return "executive";
  const blueAndGreenMinimalLayouts = new Set<InvoiceTemplateId>([
    "minimal-blue-geometric",
    "minimal-beige",
  ]);
  if (blueAndGreenMinimalLayouts.has(template)) return "minimal";
  if (
    template === "classic-black"
    || template === "classic-forest-green"
    || template === "classic-purple"
    || template === "classic-blue"
  ) return "classic";
  if (template === "modern-blue" || template === "modern-teal") return "studio";
  if (template === "azure-dark") return "bold";
  if (template === "teal-yellow" || template === "floral-purple") return "essential";
  if (template === "artistic-purple") return "executive";
  return template;
}

const INVOICE_TEMPLATE_IDS = Object.keys(
  TEMPLATE_FONT_PRESETS,
) as InvoiceTemplateId[];

const LIGHT_PAGE_INK = "#26231f";
const DARK_PAGE_INK = "#f8fafc";
const MINIMUM_PAGE_LUMINANCE = 0.62;
const MINIMUM_TEXT_CONTRAST = 4.5;
const MINIMUM_ACCENT_CONTRAST = 4.5;

function fontStack(
  variable: string,
  family: string,
  fallback: "serif" | "sans-serif" | "monospace",
): string {
  return `var(--font-${variable}, "${family}"), ${fallback}`;
}

export const INVOICE_FONT_PRESETS: readonly InvoiceFontPreset[] = [
  {
    id: "studio",
    label: "Studio",
    accent: LEGACY_INVOICE_ACCENT,
    fonts: {
      display: fontStack("aclonica", "Aclonica", "sans-serif"),
      body: fontStack("archivo", "Archivo", "sans-serif"),
      mono: fontStack("ibm-plex-mono", "IBM Plex Mono", "monospace"),
    },
  },
  {
    id: "minimal",
    label: "Minimal",
    accent: "#FFFFFF",
    fonts: {
      display: fontStack("poppins", "Poppins", "sans-serif"),
      body: fontStack("poppins", "Poppins", "sans-serif"),
      mono: fontStack("ibm-plex-mono", "IBM Plex Mono", "monospace"),
    },
  },
  {
    id: "bold",
    label: "Bold",
    accent: "#171615",
    fonts: {
      display: fontStack("archivo-black", "Archivo Black", "sans-serif"),
      body: fontStack("archivo", "Archivo", "sans-serif"),
      mono: fontStack("space-mono", "Space Mono", "monospace"),
    },
  },
  {
    id: "essential",
    label: "Essential",
    accent: "#D8F5E5",
    fonts: {
      display: fontStack("ibm-plex-sans", "IBM Plex Sans", "sans-serif"),
      body: fontStack("ibm-plex-sans", "IBM Plex Sans", "sans-serif"),
      mono: fontStack("ibm-plex-mono", "IBM Plex Mono", "monospace"),
    },
  },
  {
    id: "editorial",
    label: "Editorial",
    accent: "#EDE7DC",
    fonts: {
      display: fontStack("playfair-display", "Playfair Display", "serif"),
      body: fontStack("lora", "Lora", "serif"),
      mono: fontStack("ibm-plex-mono", "IBM Plex Mono", "monospace"),
    },
  },
  {
    id: "technical",
    label: "Technical",
    accent: "#D5E4F8",
    fonts: {
      display: fontStack("space-grotesk", "Space Grotesk", "sans-serif"),
      body: fontStack("ibm-plex-sans", "IBM Plex Sans", "sans-serif"),
      mono: fontStack("jetbrains-mono", "JetBrains Mono", "monospace"),
    },
  },
  {
    id: "classic",
    label: "Classic",
    accent: "#F5EFE6",
    fonts: {
      display: fontStack(
        "cormorant-garamond",
        "Cormorant Garamond",
        "serif",
      ),
      body: fontStack("source-sans-3", "Source Sans 3", "sans-serif"),
      mono: fontStack("ibm-plex-mono", "IBM Plex Mono", "monospace"),
    },
  },
  {
    id: "friendly",
    label: "Friendly",
    accent: "#FCE8DB",
    fonts: {
      display: fontStack("fraunces", "Fraunces", "serif"),
      body: fontStack("nunito-sans", "Nunito Sans", "sans-serif"),
      mono: fontStack("jetbrains-mono", "JetBrains Mono", "monospace"),
    },
  },
];

/**
 * Fonts that come with the operating system. Nothing is downloaded, so each
 * stack ends in a close match for devices that lack the first choice.
 */
export const SYSTEM_FONT_PRESETS: readonly InvoiceFontPreset[] = (
  [
    ["arial", "Arial", "Arial, Helvetica, sans-serif"],
    ["helvetica", "Helvetica", "Helvetica, Arial, sans-serif"],
    ["segoe-ui", "Segoe UI", '"Segoe UI", system-ui, sans-serif'],
    ["calibri", "Calibri", "Calibri, Carlito, Arial, sans-serif"],
    ["verdana", "Verdana", "Verdana, Geneva, sans-serif"],
    ["tahoma", "Tahoma", "Tahoma, Geneva, sans-serif"],
    ["trebuchet", "Trebuchet MS", '"Trebuchet MS", Tahoma, sans-serif'],
    ["century-gothic", "Century Gothic", '"Century Gothic", Futura, sans-serif'],
    ["times", "Times New Roman", '"Times New Roman", Times, serif'],
    ["georgia", "Georgia", "Georgia, serif"],
    ["cambria", "Cambria", "Cambria, Georgia, serif"],
    ["garamond", "Garamond", 'Garamond, "EB Garamond", Georgia, serif'],
    ["palatino", "Palatino", '"Palatino Linotype", Palatino, "Book Antiqua", serif'],
    ["courier", "Courier New", '"Courier New", Courier, monospace'],
    ["consolas", "Consolas", "Consolas, Menlo, monospace"],
  ] as const
).map(([key, label, stack]) => ({
  id: `sys-${key}` as const,
  label,
  accent: LEGACY_INVOICE_ACCENT,
  fonts: { display: stack, body: stack, mono: stack },
}));

const PRESETS_BY_ID = new Map(
  [...INVOICE_FONT_PRESETS, ...SYSTEM_FONT_PRESETS].map((preset) => [preset.id, preset]),
);

const HEX_COLOR = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function isInvoiceFontPresetId(
  value: string | null | undefined,
): value is InvoiceFontPresetId {
  return typeof value === "string" && PRESETS_BY_ID.has(value as InvoiceFontPresetId);
}

export function isInvoiceTemplateId(
  value: string | null | undefined,
): value is InvoiceTemplateId {
  return (
    typeof value === "string" &&
    INVOICE_TEMPLATE_IDS.includes(value as InvoiceTemplateId)
  );
}

export function getInvoiceFontPreset(
  id: string | null | undefined,
): InvoiceFontPreset {
  const preset = isInvoiceFontPresetId(id)
    ? PRESETS_BY_ID.get(id)
    : undefined;
  return preset ?? PRESETS_BY_ID.get(DEFAULT_INVOICE_FONT_PRESET)!;
}

export function presetForTemplate(
  template: string | null | undefined,
): InvoiceFontPresetId | undefined {
  return isInvoiceTemplateId(template)
    ? TEMPLATE_FONT_PRESETS[template]
    : undefined;
}

export function normalizeHexColor(
  value: string | null | undefined,
): string | null {
  if (typeof value !== "string") return null;
  const match = HEX_COLOR.exec(value.trim());
  if (!match) return null;
  const digits = match[1];
  const expanded =
    digits.length === 3
      ? digits
          .split("")
          .map((digit) => digit + digit)
          .join("")
      : digits;
  return `#${expanded.toUpperCase()}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex) ?? "#000000";
  const value = Number.parseInt(normalized.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function channelToHex(channel: number): string {
  const clamped = Math.max(0, Math.min(255, Math.round(channel)));
  return clamped.toString(16).padStart(2, "0").toUpperCase();
}

function rgbToHex(red: number, green: number, blue: number): string {
  return `#${channelToHex(red)}${channelToHex(green)}${channelToHex(blue)}`;
}

export function mixHex(from: string, to: string, weight: number): string {
  const start = hexToRgb(from);
  const end = hexToRgb(to);
  const amount = Math.max(0, Math.min(1, weight));
  return rgbToHex(
    start[0] + (end[0] - start[0]) * amount,
    start[1] + (end[1] - start[1]) * amount,
    start[2] + (end[2] - start[2]) * amount,
  );
}

function srgbToLinear(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928
    ? value / 12.92
    : Math.pow((value + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const [red, green, blue] = hexToRgb(hex);
  return (
    0.2126 * srgbToLinear(red) +
    0.7152 * srgbToLinear(green) +
    0.0722 * srgbToLinear(blue)
  );
}

export function contrastRatio(first: string, second: string): number {
  const light = Math.max(relativeLuminance(first), relativeLuminance(second));
  const dark = Math.min(relativeLuminance(first), relativeLuminance(second));
  return (light + 0.05) / (dark + 0.05);
}

export function chooseInk(
  background: string,
  darkInk: string = LIGHT_PAGE_INK,
  lightInk: string = DARK_PAGE_INK,
): string {
  return contrastRatio(background, darkInk) >= contrastRatio(background, lightInk)
    ? darkInk
    : lightInk;
}

function clampToLightSurface(accent: string): string {
  const normalized = normalizeHexColor(accent) ?? LEGACY_INVOICE_ACCENT;
  if (relativeLuminance(normalized) >= MINIMUM_PAGE_LUMINANCE) {
    return normalized;
  }
  for (let weight = 0.02; weight < 0.98; weight += 0.02) {
    const candidate = mixHex(normalized, "#FFFFFF", weight);
    if (relativeLuminance(candidate) >= MINIMUM_PAGE_LUMINANCE) {
      return candidate;
    }
  }
  return "#FFFFFF";
}

function ensureContrast(
  foreground: string,
  background: string,
  minimum: number,
): string {
  const normalized = normalizeHexColor(foreground) ?? LIGHT_PAGE_INK;
  if (contrastRatio(normalized, background) >= minimum) {
    return normalized;
  }
  const target =
    relativeLuminance(background) > 0.5 ? "#000000" : "#FFFFFF";
  for (let weight = 0.05; weight < 1; weight += 0.05) {
    const candidate = mixHex(normalized, target, weight);
    if (contrastRatio(candidate, background) >= minimum) {
      return candidate;
    }
  }
  return target;
}

function resolvePresetId(
  selection: InvoiceThemeSelection | null | undefined,
): InvoiceFontPresetId | undefined {
  if (!selection) return undefined;
  if (isInvoiceFontPresetId(selection.fontPreset)) {
    return selection.fontPreset;
  }
  return presetForTemplate(selection.template);
}

export function resolveInvoiceTheme(
  selection?: InvoiceThemeSelection | null,
  fallback?: InvoiceThemeSelection | null,
): ResolvedInvoiceTheme {
  const selectionPreset = resolvePresetId(selection);
  const fallbackPreset = resolvePresetId(fallback);
  const preset = getInvoiceFontPreset(
    selectionPreset ?? fallbackPreset ?? DEFAULT_INVOICE_FONT_PRESET,
  );

  const selectionAccent = normalizeHexColor(selection?.accentColor);
  const fallbackAccent = normalizeHexColor(fallback?.accentColor);
  const accentSource =
    selectionAccent ??
    (selectionPreset ? preset.accent : undefined) ??
    fallbackAccent ??
    preset.accent ??
    LEGACY_INVOICE_ACCENT;

  const pageBackground = clampToLightSurface(accentSource);
  const textInk = selectionAccent
    ? ensureContrast(selectionAccent, pageBackground, MINIMUM_TEXT_CONTRAST)
    : chooseInk(pageBackground);
  const accent = ensureContrast(
    accentSource,
    pageBackground,
    MINIMUM_ACCENT_CONTRAST,
  );

  return {
    presetId: preset.id,
    presetLabel: preset.label,
    fonts: preset.fonts,
    pageBackground,
    textInk,
    accent,
    accentBlockInk: chooseInk(accent),
    accentSoft: mixHex(accent, pageBackground, 0.14),
    accentLine: mixHex(accent, pageBackground, 0.42),
  };
}

export function invoiceThemeStyle(
  theme: ResolvedInvoiceTheme,
): InvoiceThemeStyle {
  return {
    "--invoice-page-bg": theme.pageBackground,
    "--invoice-text-ink": theme.textInk,
    "--invoice-accent": theme.accent,
    "--invoice-accent-block-ink": theme.accentBlockInk,
    "--invoice-accent-soft": theme.accentSoft,
    "--invoice-accent-line": theme.accentLine,
    "--invoice-display": theme.fonts.display,
    "--invoice-body": theme.fonts.body,
    "--invoice-mono": theme.fonts.mono,
  };
}
