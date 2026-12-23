import { expect, test } from "playwright/test";
import { resolveInvoiceTheme } from "../../lib/invoice/theme";
import { ensureInvoiceFonts, fontFamilyNamesFromStack } from "./invoiceFontLoading";

test("extracts concrete family names from font stacks and ignores generics", () => {
  expect(
    fontFamilyNamesFromStack(
      '"__Archivo_abc123", "Archivo", Arial, sans-serif, serif',
    ),
  ).toEqual(["__Archivo_abc123", "Archivo", "Arial"]);
  expect(fontFamilyNamesFromStack(`'Playfair Display', serif`)).toEqual([
    "Playfair Display",
  ]);
  expect(fontFamilyNamesFromStack("var(--font-poppins), monospace")).toEqual([]);
});

test("loads fonts rendered by the preview and the resolved theme", async () => {
  const loaded: string[] = [];
  let ready = false;

  const documentLike = {
    fonts: {
      load(font: string) {
        loaded.push(font);
        return Promise.resolve();
      },
      get ready() {
        ready = true;
        return Promise.resolve();
      },
    },
    defaultView: {
      getComputedStyle() {
        return { fontFamily: '"__Archivo_abc123", Arial, sans-serif' };
      },
    },
  };

  const target = {
    ownerDocument: documentLike,
    querySelector() {
      return null;
    },
  } as unknown as HTMLElement;

  await ensureInvoiceFonts(target, resolveInvoiceTheme({ template: "executive" }));

  expect(loaded).toContain('16px "__Archivo_abc123"');
  expect(loaded).toContain('16px "Playfair Display"');
  expect(loaded).toContain('16px "Lora"');
  expect(ready).toBe(true);
});

test("never blocks export when no font set is available or loading fails", async () => {
  const bareTarget = {
    ownerDocument: {},
    querySelector() {
      return null;
    },
  } as unknown as HTMLElement;

  await expect(ensureInvoiceFonts(bareTarget)).resolves.toBeUndefined();

  const failingDocument = {
    fonts: {
      load() {
        return Promise.reject(new Error("missing font"));
      },
      ready: Promise.reject(new Error("font set unavailable")),
    },
    defaultView: null,
  };
  const failingTarget = {
    ownerDocument: failingDocument,
    querySelector() {
      return null;
    },
  } as unknown as HTMLElement;

  await expect(
    ensureInvoiceFonts(failingTarget, resolveInvoiceTheme({ accentColor: "#171615" })),
  ).resolves.toBeUndefined();
});
