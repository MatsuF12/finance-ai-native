import type { Card, NewCard } from "@/domains/finance/types/card.types";

export interface CardRepository {
  insert(input: NewCard): Promise<Card>;
  list(): Promise<Card[]>;
  // Cards whose source account is the given one. One account per card, so each card appears once (ADR-036).
  listByAccount(accountId: string): Promise<Card[]>;
  findById(id: string): Promise<Card | null>;
}
