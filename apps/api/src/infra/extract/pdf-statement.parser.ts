import type { ExtractedRow } from "@/shared/types";

// Lines like "05/11/2026 PADARIA CENTRAL -42,50". Amounts use the Brazilian format: 1.234,56.
export function parseStatementRows(text: string): ExtractedRow[] {
  return splitLines(text).flatMap((line) => parseRow(line) ?? []);
}

export function parseStatementTotal(text: string): number | null {
  for (const line of splitLines(text)) {
    const [, amount = ""] = TOTAL_PATTERN.exec(line) ?? [];
    const cents = parseAmountCents(amount);
    if (cents !== null) return cents;
  }
  return null;
}

function parseRow(line: string): ExtractedRow | null {
  const [, date = "", description = "", amount = ""] = ROW_PATTERN.exec(line) ?? [];
  const amountCents = parseAmountCents(amount);
  if (amountCents === null) return null;
  return { purchaseDate: toIsoDate(date), description, amountCents };
}

// Integer arithmetic only: no float, so 1.234,56 becomes 123456 exactly.
function parseAmountCents(amount: string): number | null {
  const [, sign = "", whole = "", fraction = ""] = AMOUNT_PATTERN.exec(amount) ?? [];
  if (whole === "") return null;
  const cents = Number(whole.replaceAll(".", "")) * 100 + Number(fraction);
  return sign === "-" ? -cents : cents;
}

function toIsoDate(date: string): string {
  const [day = "", month = "", year = ""] = date.split("/");
  return `${year}-${month}-${day}`;
}

function splitLines(text: string): string[] {
  return text.split("\n").map((line) => line.trim());
}

const AMOUNT = String.raw`-?\d{1,3}(?:\.\d{3})*,\d{2}`;
const ROW_PATTERN = new RegExp(String.raw`^(\d{2}\/\d{2}\/\d{4})\s+(.+?)\s+(${AMOUNT})$`);
const TOTAL_PATTERN = new RegExp(String.raw`^total\b.*?(${AMOUNT})$`, "i");
const AMOUNT_PATTERN = /^(-?)((?:\d{1,3}(?:\.\d{3})*)),(\d{2})$/;
