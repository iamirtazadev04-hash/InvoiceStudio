import {
  DEFAULT_INVOICE_FONT_PRESET,
  getInvoiceFontPreset,
  isInvoiceFontPresetId,
} from "./theme";

export type GalleryLayout = "classic" | "banner" | "side" | "min";

export const GALLERY_LAYOUTS = [
  { id: "classic", style: "Classic" },
  { id: "banner", style: "Modern" },
  { id: "side", style: "Simple" },
  { id: "min", style: "Minimalist" },
] as const satisfies readonly { id: GalleryLayout; style: string }[];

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
  const match = /^gallery-(classic|banner|side|min)-(.+)$/.exec(templateId);
  if (!match) return null;
  const theme = GALLERY_THEMES.find((entry) => entry.slug === match[2]);
  if (!theme) return null;
  return {
    layout: match[1] as GalleryLayout,
    primary: theme.primary,
    secondary: theme.secondary,
    font: theme.font,
  };
}
