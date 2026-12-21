export function parseAmountInput(text: string): number | null {
  if (!text.includes(",") && /^\d+\.\d{2}$/.test(text.trim())) return null;
  const normalized = text.trim().replace(/\./g, "").replace(",", ".");
  if (!AMOUNT_PATTERN.test(normalized)) return null;
  const [integerPart = "0", fractionPart = ""] = normalized.split(".");
  const cents = Number(integerPart) * 100 + Number(fractionPart.padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

export function parseSignedAmountInput(text: string): number | null {
  const trimmed = text.trim();
  const negative = trimmed.startsWith("-");
  const magnitude = parseAmountInput(negative ? trimmed.slice(1) : trimmed);
  if (magnitude === null) return null;
  return negative ? -magnitude : magnitude;
}

export function centsToDecimal(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(cents);
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`;
}

const AMOUNT_PATTERN = /^\d{1,12}(\.\d{1,2})?$/;
