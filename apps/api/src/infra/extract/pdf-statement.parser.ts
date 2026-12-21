import type { ExtractedRow } from "@/shared/types";
import type { ParsedStatement } from "@/infra/extract/statement-row.types";

export const PAGE_BREAK = "\f";

export type StatementReadError =
  "invalid-statement-line" | "conferencia-divergente" | "no-transactions" | "sinal-indeterminado";

export type StatementReading =
  { ok: true; rows: ExtractedRow[]; statementTotalCents: number | null } | { ok: false; error: StatementReadError };

export function readStatement(text: string): StatementReading {
  const pages = text.split(PAGE_BREAK).map(splitLines);
  if (!pages.some((page) => page.some(isSectionLine))) return readFlat(pages.flat().join("\n"));
  return readSections(pages);
}

export function parseStatement(text: string): ParsedStatement {
  const { rows, unrecognizedLines } = scanStatement(text);
  return { rows, unrecognizedLines };
}

function scanStatement(text: string): ParsedStatement & { unsignedLines: number } {
  const rows: ExtractedRow[] = [];
  let unrecognizedLines = 0;
  let unsignedLines = 0;
  let open: OpenLine | null = null;

  for (const line of splitLines(text)) {
    if (line === "" || IGNORED_LINE_PATTERN.test(line)) continue;

    const dated = parseRow(line);
    const partial = dated === null ? parseOpenDateLine(line) : null;
    if (dated !== null || partial !== null) {
      if (open !== null) unrecognizedLines += 1;
      open = partial;
      if (dated === null) continue;
      rows.push(dated);
      if (!SIGNED_AMOUNT_PATTERN.test(line)) unsignedLines += 1;
      continue;
    }

    const valued = parseValueLine(line);
    if (valued === null) continue;
    if (open === null) {
      if (!INVOICE_HEADER_PATTERN.test(line)) unrecognizedLines += 1;
      continue;
    }
    rows.push({
      purchaseDate: open.purchaseDate,
      description: [open.description, valued.prefix].filter((part) => part !== "").join(" "),
      amountCents: valued.amountCents,
    });
    open = null;
    if (!SIGNED_AMOUNT_PATTERN.test(line)) unsignedLines += 1;
  }

  if (open !== null) unrecognizedLines += 1;
  return { rows, unrecognizedLines, unsignedLines };
}

interface OpenLine {
  purchaseDate: string;
  description: string;
}

export function parseStatementRows(text: string): ExtractedRow[] {
  return parseStatement(text).rows;
}

export function parseStatementTotal(text: string): number | null {
  const totals = splitLines(text).flatMap((line) => {
    const [, amount = ""] = TOTAL_PATTERN.exec(line) ?? [];
    const cents = parseAmountCents(amount);
    return cents === null ? [] : [{ line, cents }];
  });
  return (totals.find((total) => CLOSING_TOTAL_PATTERN.test(total.line)) ?? totals[0])?.cents ?? null;
}

function readFlat(text: string): StatementReading {
  const parsed = scanStatement(text);
  if (parsed.unrecognizedLines > 0) return { ok: false, error: "invalid-statement-line" };
  if (parsed.rows.length === 0) return { ok: false, error: "no-transactions" };
  if (parsed.unsignedLines > 0) return { ok: false, error: "sinal-indeterminado" };
  const statementTotalCents = parseStatementTotal(text);
  if (statementTotalCents !== null && sumOf(parsed.rows, (row) => row.amountCents) !== statementTotalCents) {
    return { ok: false, error: "conferencia-divergente" };
  }
  return { ok: true, rows: parsed.rows, statementTotalCents };
}

interface Section {
  day: string;
  income: boolean;
  totalCents: number;
  sumCents: number;
}

function readSections(pages: string[][]): StatementReading {
  const rows: ExtractedRow[] = [];
  const sections: Section[] = [];
  const summary: number[] = [];
  let day: string | null = null;
  let section: Section | null = null;
  let invalid = false;

  for (const page of pages) {
    let pending: string[] = [];
    for (const line of page.slice(headerEnd(page))) {
      if (line === "") continue;
      const header = SECTION_HEADER_PATTERN.exec(line);
      if (header !== null) {
        const [, date = "", type = "", sign = "", amount = ""] = header;
        if (date !== "") day = toIsoDate(date);
        const income = type.toLowerCase().startsWith("entr");
        const totalCents = parseAmountCents(amount);
        if (day === null || totalCents === null || sign !== (income ? "+" : "-")) {
          invalid = true;
          continue;
        }
        section = { day, income, totalCents, sumCents: 0 };
        sections.push(section);
        pending = [];
        continue;
      }
      if (IGNORED_LINE_PATTERN.test(line)) continue;

      const amountLine = AMOUNT_LINE_PATTERN.exec(line);
      if (amountLine === null) {
        if (section !== null) pending.push(line);
        continue;
      }
      const [, prefix = "", sign = "", core = ""] = amountLine;
      const cents = parseAmountCents(core);
      if (cents === null) {
        invalid = true;
        continue;
      }
      if (section === null) {
        if (prefix === "") summary.push(sign === "-" ? -cents : cents);
        continue;
      }
      const description = [...pending, prefix].filter((part) => part !== "").join(" ");
      rows.push({
        purchaseDate: section.day,
        description: description || UNDATED_DESCRIPTION,
        amountCents: section.income ? cents : -cents,
      });
      section.sumCents += cents;
      pending = [];
    }
  }

  if (invalid || summary.length !== SUMMARY_VALUES) return { ok: false, error: "invalid-statement-line" };
  if (rows.length === 0) return { ok: false, error: "no-transactions" };
  return reconcile(sections, summary, rows);
}

function reconcile(sections: Section[], summary: number[], rows: ExtractedRow[]): StatementReading {
  const [opening = 0, yieldCents = 0, summaryIncome = 0, summaryExpense = 0, closing = 0] = summary;
  const income = sections.filter((section) => section.income);
  const expense = sections.filter((section) => !section.income);
  const incomeTotal = sumOf(income, (section) => section.totalCents);
  const expenseTotal = sumOf(expense, (section) => section.totalCents);
  const sectionsClose = sections.every((section) => section.sumCents === section.totalCents);
  const periodClose =
    incomeTotal === Math.abs(summaryIncome) &&
    expenseTotal === Math.abs(summaryExpense) &&
    opening + yieldCents + Math.abs(summaryIncome) - Math.abs(summaryExpense) === closing;
  if (!sectionsClose || !periodClose) return { ok: false, error: "conferencia-divergente" };
  return { ok: true, rows, statementTotalCents: incomeTotal - expenseTotal };
}

function sumOf<T>(items: T[], value: (item: T) => number): number {
  return items.reduce((total, item) => total + value(item), 0);
}

function headerEnd(page: string[]): number {
  const index = page.slice(0, PAGE_HEADER_LINES).findIndex((line) => PERIOD_LINE_PATTERN.test(line));
  return index === -1 ? 0 : index + 1;
}

function isSectionLine(line: string): boolean {
  return SECTION_HEADER_PATTERN.test(line);
}

function parseRow(line: string): ExtractedRow | null {
  const [, date = "", description = "", amount = ""] = ROW_PATTERN.exec(line) ?? [];
  const amountCents = parseAmountCents(amount);
  if (amountCents === null) return null;
  return { purchaseDate: toIsoDate(date), description: description || UNDATED_DESCRIPTION, amountCents };
}

function parseValueLine(line: string): { prefix: string; amountCents: number } | null {
  const [, prefix = "", amount = ""] = VALUE_PATTERN.exec(line) ?? [];
  const amountCents = parseAmountCents(amount);
  if (amountCents === null) return null;
  return { prefix, amountCents };
}

function parseOpenDateLine(line: string): OpenLine | null {
  const [, date = "", description = ""] = OPEN_DATE_PATTERN.exec(line) ?? [];
  if (date === "") return null;
  return { purchaseDate: toIsoDate(date), description };
}

function parseAmountCents(amount: string): number | null {
  const [, sign = "", whole = "", fraction = ""] = AMOUNT_PATTERN.exec(amount) ?? [];
  if (whole === "") return null;
  const cents = Number(whole.replaceAll(".", "")) * 100 + Number(fraction);
  return sign === "-" ? -cents : cents;
}

function toIsoDate(date: string): string {
  const [day = "", month = "", year = ""] = date.split(/[\/\s]+/);
  const monthNumber = PT_MONTHS.indexOf(month.toUpperCase()) + 1;
  const isoMonth = monthNumber > 0 ? String(monthNumber).padStart(2, "0") : month;
  return `${year}-${isoMonth}-${day}`;
}

function splitLines(text: string): string[] {
  return text.split("\n").map((line) => line.trim());
}

const IGNORED_LINE_PATTERN = /^(?:total\b|saldo\b|R\$)/i;
const UNDATED_DESCRIPTION = "Lançamento sem descrição no extrato";
const SUMMARY_VALUES = 5;
const PAGE_HEADER_LINES = 6;
const PT_MONTHS = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
const MONTHS = PT_MONTHS.join("|");
const DATE = String.raw`\d{2}\/\d{2}\/\d{4}|\d{2}\s+(?:${MONTHS})\s+\d{4}`;
const AMOUNT = String.raw`(?:[+-]\s*)?\d{1,3}(?:\.\d{3})*,\d{2}`;
const CORE = String.raw`\d{1,3}(?:\.\d{3})*,\d{2}`;
const ROW_PATTERN = new RegExp(String.raw`^(${DATE})\s+(?:(?!(?:${AMOUNT})$)(.+?)\s+)?(${AMOUNT})$`, "i");
const OPEN_DATE_PATTERN = new RegExp(String.raw`^(${DATE})\s+(.+)$`, "i");
const VALUE_PATTERN = new RegExp(String.raw`^(?:(.*?)\s+)??(${AMOUNT})$`);
const SIGNED_AMOUNT_PATTERN = new RegExp(String.raw`[+-]\s*${CORE}$`);
const TOTAL_PATTERN = new RegExp(String.raw`^total\b.*?(${AMOUNT})$`, "i");
const CLOSING_TOTAL_PATTERN = /fatura|a pagar/i;
const INVOICE_HEADER_PATTERN = /^(?:fatura|cart[ãa]o|fechamento|vencimento|limite|pagamento m[ií]nimo)\b/i;
const AMOUNT_PATTERN = /^([+-]?)\s*((?:\d{1,3}(?:\.\d{3})*)),(\d{2})$/;
const SECTION_HEADER_PATTERN = new RegExp(
  String.raw`^(?:(\d{2}\s+(?:${MONTHS})\s+\d{4})\s+)?total de (entradas|sa[ií]das)\s+([+-])\s*(${CORE})$`,
  "i",
);
const AMOUNT_LINE_PATTERN = new RegExp(String.raw`^(?:(.*?)\s+)?(?:([+-])\s*)?(${CORE})$`);
const PERIOD_LINE_PATTERN = /em R\$$/i;
