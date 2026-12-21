const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatBrl(decimal: string): string {
  return BRL.format(Number(decimal));
}

export function decimalToCents(decimal: string): number {
  return Math.round(Number(decimal) * 100);
}

export function formatDayMonth(isoDate: string): string {
  const [, month = "", day = ""] = isoDate.split("-");
  return `${day}/${month}`;
}
