import {
  DEFAULT_INVOICE_FONT_PRESET,
  getInvoiceFontPreset,
  isInvoiceFontPresetId,
} from "./theme";

/** Layouts that come in several colours (`gallery-<layout>-<colour>`). */
export type ColourGalleryLayout = "classic" | "banner" | "side" | "min";
/** Layouts with one fixed palette (`gallery-<layout>-<name>`). */
export type FixedGalleryLayout =
  | "ochre" | "indigo" | "blueprint" | "rose" | "lime"
  | "teal" | "violet" | "midnight" | "sunset"
  | "beige" | "terracotta" | "forest" | "charcoal" | "blue";
export type GalleryLayout = ColourGalleryLayout | FixedGalleryLayout;

export const GALLERY_LAYOUTS = [
  { id: "classic", style: "Classic" },
  { id: "banner", style: "Modern" },
  { id: "side", style: "Simple" },
  { id: "min", style: "Minimalist" },
  { id: "ochre", style: "Ochre Ledger" },
  { id: "indigo", style: "Indigo Architect" },
  { id: "blueprint", style: "Blueprint Professional" },
  { id: "rose", style: "Rose Modern" },
  { id: "lime", style: "Lime Geometric" },
  { id: "teal", style: "Teal Horizon" },
  { id: "violet", style: "Violet Split" },
  { id: "midnight", style: "Midnight Tech" },
  { id: "sunset", style: "Sunset Editorial" },
  { id: "beige", style: "Editorial Beige" },
  { id: "terracotta", style: "Creative Terracotta" },
  { id: "forest", style: "Forest Corporate" },
  { id: "charcoal", style: "Executive Charcoal" },
  { id: "blue", style: "Modern Blue" },
] as const satisfies readonly { id: GalleryLayout; style: string }[];

const FIXED_LAYOUT_IDS: readonly string[] = [
  "ochre", "indigo", "blueprint", "rose", "lime", "teal", "violet", "midnight", "sunset",
  "beige", "terracotta", "forest", "charcoal", "blue",
];

export function isFixedGalleryLayout(layout: string | null | undefined): layout is FixedGalleryLayout {
  return typeof layout === "string" && FIXED_LAYOUT_IDS.includes(layout);
}

const FIXED_FONT = '"Helvetica Neue", Arial, sans-serif';

/** The single palette of each fixed layout. */
export const FIXED_GALLERY_THEMES = {
  ochre: { slug: "ledger", name: "Ochre Ledger", color: "Ochre", primary: "#a8803e", secondary: "#ece0c8", hex: "#a8803e", font: FIXED_FONT },
  indigo: { slug: "architect", name: "Indigo Architect", color: "Indigo", primary: "#2a3f94", secondary: "#f6f8fd", hex: "#2a3f94", font: FIXED_FONT },
  blueprint: { slug: "professional", name: "Blueprint Professional", color: "Blueprint", primary: "#2c4a6e", secondary: "#f1f4f8", hex: "#2c4a6e", font: FIXED_FONT },
  rose: { slug: "modern", name: "Rose Modern", color: "Rose", primary: "#8e4a5c", secondary: "#f5e6ea", hex: "#8e4a5c", font: FIXED_FONT },
  lime: { slug: "geometric", name: "Lime Geometric", color: "Lime", primary: "#9bc23f", secondary: "#e6f0cc", hex: "#9bc23f", font: FIXED_FONT },
  teal: { slug: "horizon", name: "Teal Horizon", color: "Teal", primary: "#4aa89c", secondary: "#d7f0ea", hex: "#4aa89c", font: FIXED_FONT },
  violet: { slug: "split", name: "Violet Split", color: "Violet", primary: "#6a4fb8", secondary: "#efeafb", hex: "#6a4fb8", font: FIXED_FONT },
  midnight: { slug: "tech", name: "Midnight Tech", color: "Midnight", primary: "#3dd6c0", secondary: "#0f1822", hex: "#3dd6c0", font: FIXED_FONT },
  sunset: { slug: "editorial", name: "Sunset Editorial", color: "Sunset", primary: "#d9633f", secondary: "#f5e3da", hex: "#d9633f", font: FIXED_FONT },
  beige: { slug: "editorial", name: "Editorial Beige", color: "Beige", primary: "#8b6f3e", secondary: "#f8f4ec", hex: "#cdb994", font: 'Georgia, "Times New Roman", serif' },
  terracotta: { slug: "creative", name: "Creative Terracotta", color: "Terracotta", primary: "#b85c41", secondary: "#f5e3da", hex: "#b85c41", font: FIXED_FONT },
  forest: { slug: "corporate", name: "Forest Corporate", color: "Forest", primary: "#1b4d3e", secondary: "#eef5f1", hex: "#1b4d3e", font: FIXED_FONT },
  charcoal: { slug: "executive", name: "Executive Charcoal", color: "Charcoal", primary: "#131c33", secondary: "#fbfaf7", hex: "#131c33", font: FIXED_FONT },
  blue: { slug: "modern", name: "Modern Blue", color: "Blue", primary: "#2f6fff", secondary: "#eef4ff", hex: "#2f6fff", font: FIXED_FONT },
} as const satisfies Record<FixedGalleryLayout, { slug: string; name: string; color: string; primary: string; secondary: string; hex: string; font: string }>;

export const GALLERY_THEMES = [
  { slug: "forest-green", name: "Forest Green", color: "Green", primary: "#1f5a3d", secondary: "#e6f0ea", hex: "#1f5a3d", font: 'Georgia, "Times New Roman", serif' },
  { slug: "sky-blue", name: "Sky Blue", color: "Blue", primary: "#2f7fc1", secondary: "#e8f2fa", hex: "#2f7fc1", font: 'system-ui, -apple-system, "Segoe UI", sans-serif' },
  { slug: "charcoal", name: "Charcoal", color: "Black", primary: "#262626", secondary: "#ececec", hex: "#262626", font: '"Helvetica Neue", Arial, sans-serif' },
  { slug: "royal-purple", name: "Royal Purple", color: "Purple", primary: "#5b3fa0", secondary: "#eee9f8", hex: "#5b3fa0", font: 'Georgia, "Times New Roman", serif' },
  { slug: "brick-red", name: "Brick Red", color: "Red", primary: "#b3322f", secondary: "#faeae9", hex: "#b3322f", font: 'system-ui, -apple-system, "Segoe UI", sans-serif' },
  { slug: "sand", name: "Sand", color: "Beige", primary: "#8a6a3b", secondary: "#f4eee2", hex: "#c9b48a", font: 'Georgia, "Times New Roman", serif' },
  { slug: "deep-teal", name: "Deep Teal", color: "Teal", primary: "#0f7f7a", secondary: "#e2f3f2", hex: "#0f7f7a", font: '"Helvetica Neue", Arial, sans-serif' },
  { slug: "apricot", name: "Apricot", color: "Orange", primary: "#d1601f", secondary: "#fcece0", hex: "#d1601f", font: 'system-ui, -apple-system, "Segoe UI", sans-serif' },
] as const;

/** The style filter shown on the public template gallery. */
export const GALLERY_CATEGORIES = ["Classic", "Modern", "Simple", "Minimalist"] as const;
export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];

/** Which filter category each layout belongs to. */
const GALLERY_CATEGORY_BY_LAYOUT: Record<GalleryLayout, GalleryCategory> = {
  classic: "Classic", ochre: "Classic", beige: "Classic", charcoal: "Classic",
  banner: "Modern", indigo: "Modern", rose: "Modern", lime: "Modern",
  teal: "Modern", midnight: "Modern", sunset: "Modern", terracotta: "Modern",
  side: "Simple", violet: "Simple", forest: "Simple",
  min: "Minimalist", blueprint: "Minimalist", blue: "Minimalist",
};

export interface ListedGalleryTemplate {
  id: string;
  layout: GalleryLayout;
  style: string;
  category: GalleryCategory;
  name: string;
  color: string;
  primary: string;
  secondary: string;
  hex: string;
  font: string;
}

/**
 * Templates offered in galleries and pickers: one per style.
 * GALLERY_THEMES stays complete so existing invoices and the editor's colour swatches keep working.
 */
export const LISTED_GALLERY_TEMPLATES: readonly ListedGalleryTemplate[] = GALLERY_LAYOUTS.map((layout) => {
  const theme = isFixedGalleryLayout(layout.id) ? FIXED_GALLERY_THEMES[layout.id] : GALLERY_THEMES[0];
  return {
    id: `gallery-${layout.id}-${theme.slug}`,
    layout: layout.id,
    style: layout.style,
    category: GALLERY_CATEGORY_BY_LAYOUT[layout.id],
    name: layout.style,
    color: theme.color,
    primary: theme.primary,
    secondary: theme.secondary,
    hex: theme.hex,
    font: theme.font,
  };
});

/** Shown when the user has not picked a template. */
export const DEFAULT_GALLERY_TEMPLATE_ID = "gallery-classic-forest-green";

export interface ResolvedGalleryTemplate {
  layout: GalleryLayout;
  primary: string;
  secondary: string;
  font: string;
  /** Set when the user picked a font; otherwise body text keeps the template default. */
  bodyFont?: string;
}

/** Apply the Typography choice. "studio" is the stored default and means "keep the template fonts". */
export function applyGalleryFont(
  template: ResolvedGalleryTemplate,
  fontPreset: string | null | undefined,
): ResolvedGalleryTemplate {
  if (!isInvoiceFontPresetId(fontPreset) || fontPreset === DEFAULT_INVOICE_FONT_PRESET) return template;
  const { fonts } = getInvoiceFontPreset(fontPreset);
  return { ...template, font: fonts.display, bodyFont: fonts.body };
}

/** Resolve a `gallery-<layout>-<theme>` template id to its design tokens. */
export function resolveGalleryTemplate(
  templateId: string | null | undefined,
): ResolvedGalleryTemplate | null {
  if (!templateId) return null;
  const match = /^gallery-(classic|banner|side|min|ochre|indigo|blueprint|rose|lime|teal|violet|midnight|sunset|beige|terracotta|forest|charcoal|blue)-(.+)$/.exec(templateId);
  if (!match) return null;
  const layout = match[1] as GalleryLayout;
  const theme = isFixedGalleryLayout(layout)
    ? (FIXED_GALLERY_THEMES[layout].slug === match[2] ? FIXED_GALLERY_THEMES[layout] : undefined)
    : GALLERY_THEMES.find((entry) => entry.slug === match[2]);
  if (!theme) return null;
  return {
    layout,
    primary: theme.primary,
    secondary: theme.secondary,
    font: theme.font,
  };
}
