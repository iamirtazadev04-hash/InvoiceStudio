export const SUPPORTED_CURRENCIES = ["USD", "EUR", "GBP", "PKR", "AED", "CAD", "AUD"] as const;

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export function formatCurrencyAmount(
  value: string | number | null | undefined,
  currency: string,
): string {
  const amount = Number(value);
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const code = currency.trim().toUpperCase();
  const validCode = /^[A-Z]{3}$/.test(code) ? code : "USD";

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: validCode,
      ...(SUPPORTED_CURRENCIES.includes(validCode as SupportedCurrency)
        ? { currencyDisplay: "narrowSymbol" as const }
        : { currencyDisplay: "code" as const }),
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeAmount);
  } catch {
    return `${validCode} ${safeAmount.toFixed(2)}`;
  }
}

export function currencySymbol(currency: string): string {
  const code = currency.trim().toUpperCase();
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: /^[A-Z]{3}$/.test(code) ? code : "USD",
      currencyDisplay: "narrowSymbol",
    })
      .formatToParts(0)
      .find((part) => part.type === "currency")?.value ?? code;
  } catch {
    return /^[A-Z]{3}$/.test(code) ? code : "USD";
  }
}
