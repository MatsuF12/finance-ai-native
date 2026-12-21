import type { Card, NewCard } from "@/domains/finance/types/card.types";

export interface CardRepository {
  insert(input: NewCard): Promise<Card>;
  list(): Promise<Card[]>;
  listByAccount(accountId: string): Promise<Card[]>;
  findById(id: string): Promise<Card | null>;
  update(id: string, fields: NewCard): Promise<Card | null>;
}
