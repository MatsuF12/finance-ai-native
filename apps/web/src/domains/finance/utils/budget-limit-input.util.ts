import { decimalToCents } from "@/domains/finance/utils/format.util";
import { formatMoney } from "@/shared/utils/format.util";

export function maskAmount(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 14);
  return digits === "" ? "" : formatMoney(Number(digits)).replace("R$ ", "");
}

export function limitToInput(decimal: string): string {
  return decimal === "" ? "" : formatMoney(decimalToCents(decimal)).replace("R$ ", "");
}

export function normalizeLimit(input: string): string | null {
  const compact = input.trim().replace(/\s/g, "");
  const decimal = compact.includes(",") ? compact.replace(/\./g, "").replace(",", ".") : compact;
  return /^\d+(\.\d{1,2})?$/.test(decimal) ? decimal : null;
}
