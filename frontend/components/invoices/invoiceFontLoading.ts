import type { ResolvedInvoiceTheme } from "../../lib/invoice/theme";

type FontSetLike = {
  load?: (font: string, text?: string) => Promise<unknown>;
  ready?: Promise<unknown>;
};

type FontDocumentLike = {
  fonts?: FontSetLike;
  defaultView?: {
    getComputedStyle: (element: Element) => { fontFamily: string };
  } | null;
};

const GENERIC_FAMILIES = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
  "emoji",
  "math",
  "fangsong",
]);

const FONT_LOAD_TEXT = "Invoice Studio 0123456789";

export function fontFamilyNamesFromStack(stack: string): string[] {
  return stack
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !part.startsWith("var("))
    .map((part) => part.replace(/^["']|["']$/g, "").trim())
    .filter(
      (family) =>
        family.length > 0 && !GENERIC_FAMILIES.has(family.toLowerCase()),
    );
}

function themeFontFamilies(theme?: ResolvedInvoiceTheme): string[] {
  if (!theme) return [];
  const families = new Set<string>();
  for (const stack of [theme.fonts.display, theme.fonts.body, theme.fonts.mono]) {
    const matches = stack.matchAll(/var\([^,]+,\s*["']([^"']+)["']\)/g);
    for (const match of matches) {
      const family = match[1].trim();
      if (family && !GENERIC_FAMILIES.has(family.toLowerCase())) {
        families.add(family);
      }
    }
    for (const family of fontFamilyNamesFromStack(stack)) {
      families.add(family);
    }
  }
  return Array.from(families);
}

export async function ensureInvoiceFonts(
  target: HTMLElement,
  theme?: ResolvedInvoiceTheme,
): Promise<void> {
  const doc = (target?.ownerDocument ??
    (typeof document !== "undefined" ? document : undefined)) as
    | FontDocumentLike
    | undefined;
  const view = doc?.defaultView;
  const fontSet = doc?.fonts;
  const families = new Set<string>();

  if (view) {
    const probes = [
      target,
      target?.querySelector?.("h3"),
      target?.querySelector?.("h4"),
      target?.querySelector?.("footer"),
    ];
    for (const probe of probes) {
      if (!probe) continue;
      try {
        for (const family of fontFamilyNamesFromStack(
          view.getComputedStyle(probe).fontFamily,
        )) {
          families.add(family);
        }
      } catch {
        // Fall through to the theme stacks below.
      }
    }
  }

  for (const family of themeFontFamilies(theme)) {
    families.add(family);
  }

  if (!fontSet) return;

  if (typeof fontSet.load === "function") {
    await Promise.all(
      Array.from(families).map(async (family) => {
        try {
          await fontSet.load?.(`16px "${family}"`, FONT_LOAD_TEXT);
        } catch {
          // A missing font must not block printing or PDF export.
        }
      }),
    );
  }

  try {
    await fontSet.ready;
  } catch {
    // Font loading failures fall back to the browser's configured stacks.
  }
}
