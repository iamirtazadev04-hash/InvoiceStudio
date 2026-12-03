import { formatCurrencyAmount } from "./currency";

export function formatUsdAmount(value: string | number | null | undefined): string {
  return formatCurrencyAmount(value, "USD");
}
