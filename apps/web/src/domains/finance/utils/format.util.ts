const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

// The API sends decimal strings. Number() is only used here, to format for display.
export function formatBrl(decimal: string): string {
  return BRL.format(Number(decimal));
}

export function formatDayMonth(isoDate: string): string {
  const [, month = "", day = ""] = isoDate.split("-");
  return `${day}/${month}`;
}
