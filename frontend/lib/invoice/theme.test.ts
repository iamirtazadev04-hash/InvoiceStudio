import { expect, test } from "playwright/test";
import {
  INVOICE_FONT_PRESETS,
  LEGACY_INVOICE_ACCENT,
  TEMPLATE_FONT_PRESETS,
  contrastRatio,
  getGalleryTemplateAccent,
  getInvoiceFontPreset,
  invoiceThemeStyle,
  mixHex,
  normalizeHexColor,
  presetForTemplate,
  relativeLuminance,
  resolveInvoiceTheme,
} from "./theme";

test("defines eight unique font presets with self-hosted variable stacks", () => {
  expect(INVOICE_FONT_PRESETS).toHaveLength(8);
  expect(new Set(INVOICE_FONT_PRESETS.map((preset) => preset.id)).size).toBe(8);

  for (const preset of INVOICE_FONT_PRESETS) {
    expect(preset.label.length).toBeGreaterThan(0);
    for (const stack of Object.values(preset.fonts)) {
      expect(stack).toContain("var(--font-");
      expect(stack).toMatch(/(serif|sans-serif|monospace)$/);
    }
  }
});

test("maps every invoice template to an approved preset", () => {
  expect(TEMPLATE_FONT_PRESETS).toEqual({
    classic: "studio",
    minimal: "minimal",
    bold: "bold",
    studio: "studio",
    essential: "essential",
    executive: "editorial",
  });
  expect(presetForTemplate("executive")).toBe("editorial");
  expect(presetForTemplate("unknown")).toBeUndefined();
});

test("explicit invoice theme fields override template defaults", () => {
  const theme = resolveInvoiceTheme({
    template: "executive",
    fontPreset: "technical",
    accentColor: "#D5E4F8",
  });

  expect(theme.presetId).toBe("technical");
  expect(theme.fonts.display).toContain("--font-space-grotesk");
  expect(theme.pageBackground).toBe("#D5E4F8");
});

test("template selection applies its preset fonts and accent", () => {
  const theme = resolveInvoiceTheme({ template: "minimal" });

  expect(theme.presetId).toBe("minimal");
  expect(theme.fonts.body).toContain("--font-poppins");
  expect(theme.pageBackground).toBe("#FFFFFF");
});

test("gallery template selection preserves each color category accent", () => {
  expect(getGalleryTemplateAccent("gallery-classic-forest-green")).toBe("#1f5a3d");
  expect(getGalleryTemplateAccent("gallery-banner-sky-blue")).toBe("#2f7fc1");
  expect(getGalleryTemplateAccent("gallery-side-charcoal")).toBe("#262626");
  expect(getGalleryTemplateAccent("gallery-min-royal-purple")).toBe("#5b3fa0");
  expect(getGalleryTemplateAccent("gallery-classic-brick-red")).toBe("#b3322f");
  expect(getGalleryTemplateAccent("gallery-banner-sand")).toBe("#8a6a3b");
  expect(getGalleryTemplateAccent("gallery-side-deep-teal")).toBe("#0f7f7a");
  expect(getGalleryTemplateAccent("gallery-min-apricot")).toBe("#d1601f");
  expect(getGalleryTemplateAccent("classic")).toBeUndefined();
});

test("fallback branding applies to new invoices but explicit invoice values win", () => {
  const branded = resolveInvoiceTheme(
    {},
    { fontPreset: "minimal", accentColor: "#D8F5E5" },
  );
  expect(branded.presetId).toBe("minimal");
  expect(branded.pageBackground).toBe("#D8F5E5");

  const overridden = resolveInvoiceTheme(
    { accentColor: "#FCE8DB" },
    { fontPreset: "minimal", accentColor: "#D8F5E5" },
  );
  expect(overridden.presetId).toBe("minimal");
  expect(overridden.pageBackground).toBe("#FCE8DB");
});

test("template preset defaults win over global branding defaults", () => {
  const theme = resolveInvoiceTheme(
    { template: "bold" },
    { accentColor: "#D8F5E5" },
  );

  expect(theme.presetId).toBe("bold");
  expect(theme.accent).toBe("#171615");
});

test("pre-feature invoices fall back to the legacy studio theme", () => {
  const theme = resolveInvoiceTheme();
  const legacy = getInvoiceFontPreset("studio");

  expect(theme.presetId).toBe("studio");
  expect(theme.fonts).toEqual(legacy.fonts);
  expect(theme.pageBackground).toBe(LEGACY_INVOICE_ACCENT);
  expect(contrastRatio(theme.textInk, theme.pageBackground)).toBeGreaterThanOrEqual(4.5);
});

test("invalid selections fall back safely instead of leaking values", () => {
  const theme = resolveInvoiceTheme({
    template: "not-a-template",
    fontPreset: "not-a-preset",
    accentColor: "not-a-color",
  });

  expect(theme.presetId).toBe("studio");
  expect(theme.pageBackground).toBe(LEGACY_INVOICE_ACCENT);
});

test("dark accents are clamped to a readable light page with accessible tokens", () => {
  const theme = resolveInvoiceTheme({ accentColor: "#171615" });

  expect(relativeLuminance(theme.pageBackground)).toBeGreaterThanOrEqual(0.62);
  expect(contrastRatio(theme.textInk, theme.pageBackground)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(theme.accent, theme.pageBackground)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(theme.accentBlockInk, theme.accent)).toBeGreaterThanOrEqual(4.5);
});

test("normalizes hex colors and mixes channels deterministically", () => {
  expect(normalizeHexColor("#abc")).toBe("#AABBCC");
  expect(normalizeHexColor("171615")).toBe("#171615");
  expect(normalizeHexColor("#abcd")).toBeNull();
  expect(normalizeHexColor("slate")).toBeNull();
  expect(mixHex("#000000", "#FFFFFF", 0.5)).toBe("#808080");
  expect(mixHex("#000000", "#FFFFFF", 0)).toBe("#000000");
  expect(mixHex("#000000", "#FFFFFF", 1)).toBe("#FFFFFF");
});

test("emits the full approved invoice theme token set", () => {
  const style = invoiceThemeStyle(resolveInvoiceTheme({ template: "executive" }));

  expect(style).toMatchObject({
    "--invoice-page-bg": expect.any(String),
    "--invoice-text-ink": expect.any(String),
    "--invoice-accent": expect.any(String),
    "--invoice-accent-block-ink": expect.any(String),
    "--invoice-accent-soft": expect.any(String),
    "--invoice-accent-line": expect.any(String),
  });
  expect(style["--invoice-display"]).toContain("--font-playfair-display");
  expect(style["--invoice-body"]).toContain("--font-lora");
  expect(style["--invoice-mono"]).toContain("--font-ibm-plex-mono");
});
