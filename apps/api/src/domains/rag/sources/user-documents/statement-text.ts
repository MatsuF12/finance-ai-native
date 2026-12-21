export interface StatementTextLine {
  linePosition: number;
  page?: number;
  purchaseDate: string;
  description: string;
  amountCents: number;
}

export interface StatementTextInput {
  kind: "card" | "account";
  periodStart: string | null;
  periodEnd: string | null;
  lines: readonly StatementTextLine[];
}

export function statementText(input: StatementTextInput): string {
  const type = input.kind === "card" ? "cartão" : "conta";
  const period =
    input.periodStart !== null && input.periodEnd !== null
      ? `${input.periodStart} a ${input.periodEnd}`
      : "sem período";
  return input.lines
    .map((line) => {
      const page = line.page === undefined ? "" : ` | página ${line.page}`;
      const header = `[tipo ${type} | período ${period} | linha ${line.linePosition}${page}]`;
      return `${header} ${line.purchaseDate} ${line.description} ${formatAmount(line.amountCents)}`;
    })
    .join("\n");
}

function formatAmount(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(cents);
  const whole = Math.floor(absolute / 100);
  const fraction = String(absolute % 100).padStart(2, "0");
  return `${sign}${whole},${fraction}`;
}
