import type { CardItem, ImportBody } from "@/domains/finance/types/finance-api.types";

type ImportOrigin = Pick<ImportBody, "card_id" | "period_start" | "period_end">;

export function importOriginOf(item: ImportOrigin, cards: CardItem[] | null): string {
  if (item.card_id === null) return "Extrato bancário";
  const card = cards?.find((candidate) => candidate.id === item.card_id);
  const name = card === undefined ? "Cartão vinculado" : `Cartão ${card.name}`;
  if (item.period_start === null) return name;
  const end = item.period_end === null ? "" : ` a ${isoDateToBr(item.period_end)}`;
  return `${name} · ciclo ${isoDateToBr(item.period_start)}${end}`;
}

export function isoDateToBr(isoDate: string): string {
  const [year = "", month = "", day = ""] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}
