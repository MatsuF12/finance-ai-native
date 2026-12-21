import type { Result } from "@/shared/types";

export function parseDecimalToCents(value: string): Result<number, "invalid-decimal"> {
  const match = DECIMAL_PATTERN.exec(value);
  if (match === null) return { ok: false, error: "invalid-decimal" };

  const [, sign = "", integerPart = "", fractionPart = ""] = match;
  const magnitude = Number(integerPart) * 100 + Number(fractionPart.padEnd(2, "0"));

  return { ok: true, value: sign === "-" && magnitude > 0 ? -magnitude : magnitude };
}

export function formatCentsToDecimal(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const magnitude = Math.abs(cents);
  const integerPart = Math.floor(magnitude / 100);
  const fractionPart = String(magnitude % 100).padStart(2, "0");

  return `${sign}${integerPart}.${fractionPart}`;
}

const DECIMAL_PATTERN = /^(-?)(\d{1,12})(?:\.(\d{1,2}))?$/;
