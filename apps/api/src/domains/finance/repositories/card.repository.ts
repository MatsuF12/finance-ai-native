import { z } from "zod";
import type { Db } from "@/infra/db";
import type { CardRepository } from "@/domains/finance/ports/card-repository.port";
import { cardRowSchema, type Card, type NewCard } from "@/domains/finance/types/card.types";
import { formatCentsToDecimal } from "@/domains/finance/utils/money.util";

export function createCardRepository(db: Db, userId: string): CardRepository {
  return {
    async insert(input: NewCard): Promise<Card> {
      const [card] = parseCards(await db.query(INSERT_CARD_SQL, [userId, ...cardFieldParams(input)]));
      if (card === undefined) throw new Error("INSERT INTO card returned no row");
      return card;
    },
    async list() {
      return parseCards(await db.query(LIST_CARDS_SQL, [userId]));
    },
    async listByAccount(accountId) {
      return parseCards(await db.query(LIST_CARDS_BY_ACCOUNT_SQL, [userId, accountId]));
    },
    async findById(id) {
      const [card] = parseCards(await db.query(FIND_CARD_SQL, [userId, id]));
      return card ?? null;
    },
    async update(id, fields) {
      const [card] = parseCards(await db.query(UPDATE_CARD_SQL, [userId, id, ...cardFieldParams(fields)]));
      return card ?? null;
    },
  };
}

function parseCards(rows: Record<string, unknown>[]): Card[] {
  return z.array(cardRowSchema).parse(rows);
}

function cardFieldParams(input: NewCard): unknown[] {
  return [
    input.name,
    input.issuer,
    input.brand,
    input.accountId,
    input.closingDay,
    input.dueDay,
    input.paymentDay,
    toNumeric(input.actualLimitCents),
    toNumeric(input.configuredLimitCents),
  ];
}

function toNumeric(cents: number | null): string | null {
  return cents === null ? null : formatCentsToDecimal(cents);
}

const CARD_COLUMNS = `id, name, issuer, brand, account_id, closing_day, due_day, payment_day, actual_limit, configured_limit, created_at, updated_at`;
const INSERT_CARD_SQL = `INSERT INTO card (user_id, name, issuer, brand, account_id, closing_day, due_day, payment_day, actual_limit, configured_limit) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING ${CARD_COLUMNS}`;
const UPDATE_CARD_SQL = `UPDATE card SET name = $3, issuer = $4, brand = $5, account_id = $6, closing_day = $7, due_day = $8,
    payment_day = $9, actual_limit = $10, configured_limit = $11, updated_at = now()
  WHERE user_id = $1 AND id = $2 RETURNING ${CARD_COLUMNS}`;
const LIST_CARDS_SQL = `SELECT ${CARD_COLUMNS} FROM card WHERE user_id = $1 ORDER BY created_at, id`;
const LIST_CARDS_BY_ACCOUNT_SQL = `SELECT ${CARD_COLUMNS} FROM card WHERE user_id = $1 AND account_id = $2 ORDER BY created_at, id`;
const FIND_CARD_SQL = `SELECT ${CARD_COLUMNS} FROM card WHERE user_id = $1 AND id = $2`;
