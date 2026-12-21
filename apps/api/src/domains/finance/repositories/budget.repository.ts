import { z } from "zod";
import type { Db } from "@/infra/db";
import type { BudgetRepository } from "@/domains/finance/ports/budget-repository.port";
import {
  budgetCategoryRowSchema,
  budgetSettingsRowSchema,
  categoryBudgetRowSchema,
  reserveMovementRowSchema,
  type BudgetSettings,
  type ReserveMovement,
} from "@/domains/finance/types/budget.types";
import { centsField } from "@/domains/finance/types/field.types";
import { reserveCoverOf } from "@/domains/finance/utils/budget-policy.util";
import { formatCentsToDecimal } from "@/domains/finance/utils/money.util";

export function createBudgetRepository(db: Db, userId: string): BudgetRepository {
  return {
    async findSettings() {
      const [settings] = parseSettings(await db.query(FIND_SETTINGS_SQL, [userId]));
      return settings ?? null;
    },
    async upsertPeriod(input) {
      const [settings] = parseSettings(await db.query(UPSERT_PERIOD_SQL, [userId, input.startDay]));
      if (settings === undefined) throw new Error('INSERT INTO "budget" returned no row');
      return settings;
    },
    async listCategories() {
      return z.array(categoryBudgetRowSchema).parse(await db.query(LIST_CATEGORIES_SQL, [userId]));
    },
    async recordSurplus(categoryBudgetId, periodMonth, amountCents) {
      return db.withTransaction(async (tx) => {
        const inserted = await tx.query(INSERT_SURPLUS_SQL, [
          userId,
          categoryBudgetId,
          periodMonth,
          formatCentsToDecimal(amountCents),
        ]);
        if (inserted.length === 0) return false;
        await tx.query(ADD_TO_RESERVE_SQL, [userId, formatCentsToDecimal(amountCents)]);
        return true;
      });
    },
    async coverOverspend(categoryBudgetId, periodMonth, overspendCents) {
      return db.withTransaction(async (tx) => {
        const [reserve] = z.array(reserveRowSchema).parse(await tx.query(LOCK_RESERVE_SQL, [userId]));
        if (reserve === undefined) return { coveredCents: 0, reserveBalanceCents: 0 };

        const [previous] = z
          .array(movementRowSchema)
          .parse(await tx.query(PREVIOUS_OVERSPEND_SQL, [userId, categoryBudgetId, periodMonth]));
        const previousCents = previous?.amount ?? 0;
        const { coveredCents, deltaCents } = reserveCoverOf({
          reserveCents: reserve.reserve_balance,
          alreadyCoveredCents: previousCents,
          overspendCents,
        });
        if (deltaCents === 0) return { coveredCents, reserveBalanceCents: reserve.reserve_balance };

        await tx.query(UPSERT_OVERSPEND_SQL, [
          userId,
          categoryBudgetId,
          periodMonth,
          formatCentsToDecimal(coveredCents),
        ]);
        await tx.query(SUBTRACT_FROM_RESERVE_SQL, [userId, formatCentsToDecimal(deltaCents)]);
        return { coveredCents, reserveBalanceCents: reserve.reserve_balance - deltaCents };
      });
    },
    async listReserveMovements(): Promise<ReserveMovement[]> {
      return z.array(reserveMovementRowSchema).parse(await db.query(LIST_RESERVE_MOVEMENTS_SQL, [userId]));
    },
    async recordSurplusBatch(entries) {
      if (entries.length === 0) return;
      await db.withTransaction(async (tx) => {
        const params: unknown[] = [userId];
        const rows = entries.map((entry) => {
          params.push(entry.categoryBudgetId, entry.periodMonth, formatCentsToDecimal(entry.amountCents));
          const at = params.length - 2;
          return `($1, $${at}, $${at + 1}, 'surplus_inflow', $${at + 2})`;
        });
        const inserted = z
          .array(amountRowSchema)
          .parse(await tx.query(`${BATCH_SURPLUS_INSERT_SQL} ${rows.join(", ")} ${BATCH_SURPLUS_CONFLICT_SQL}`, params));
        if (inserted.length === 0) return;
        const totalCents = inserted.reduce((sum, row) => sum + row.amount, 0);
        await tx.query(ADD_TO_RESERVE_SQL, [userId, formatCentsToDecimal(totalCents)]);
      });
    },
    async coverOverspendBatch(entries) {
      if (entries.length === 0) return;
      await db.withTransaction(async (tx) => {
        const [reserve] = z.array(reserveRowSchema).parse(await tx.query(LOCK_RESERVE_SQL, [userId]));
        if (reserve === undefined) return;

        const previous = new Map(
          z
            .array(previousOverspendRowSchema)
            .parse(
              await tx.query(PREVIOUS_OVERSPEND_BATCH_SQL, [
                userId,
                [...new Set(entries.map((entry) => entry.categoryBudgetId))],
                [...new Set(entries.map((entry) => entry.periodMonth))],
              ]),
            )
            .map((row): [string, number] => [overspendKey(row.category_budget_id, row.period_month), row.amount]),
        );

        let balanceCents = reserve.reserve_balance;
        let totalDeltaCents = 0;
        const writes: { categoryBudgetId: string; periodMonth: string; coveredCents: number }[] = [];
        for (const entry of entries) {
          const { coveredCents, deltaCents } = reserveCoverOf({
            reserveCents: balanceCents,
            alreadyCoveredCents: previous.get(overspendKey(entry.categoryBudgetId, entry.periodMonth)) ?? 0,
            overspendCents: entry.overspendCents,
          });
          if (deltaCents === 0) continue;
          writes.push({ categoryBudgetId: entry.categoryBudgetId, periodMonth: entry.periodMonth, coveredCents });
          balanceCents -= deltaCents;
          totalDeltaCents += deltaCents;
        }
        if (writes.length === 0) return;

        const params: unknown[] = [userId];
        const rows = writes.map((write) => {
          params.push(write.categoryBudgetId, write.periodMonth, formatCentsToDecimal(write.coveredCents));
          const at = params.length - 2;
          return `($1, $${at}, $${at + 1}, 'overspend_outflow', $${at + 2})`;
        });
        await tx.query(`${BATCH_OVERSPEND_INSERT_SQL} ${rows.join(", ")} ${BATCH_OVERSPEND_CONFLICT_SQL}`, params);
        await tx.query(SUBTRACT_FROM_RESERVE_SQL, [userId, formatCentsToDecimal(totalDeltaCents)]);
      });
    },
    async coveredOverspend(periodMonth) {
      const rows = z.array(coveredRowSchema).parse(await db.query(COVERED_OVERSPEND_SQL, [userId, periodMonth]));
      return new Map(rows.map((row) => [row.category_budget_id, row.amount]));
    },
    async ensureDefaultBudgetCategories() {
      await db.query(ENSURE_DEFAULT_BUDGET_CATEGORIES_SQL, [userId]);
    },
    async listBudgetCategoryNames() {
      const rows = z.array(budgetCategoryRowSchema).parse(await db.query(LIST_BUDGET_CATEGORIES_SQL, [userId]));
      return rows.map((row) => row.name);
    },
    async hasBudgetCategory(name) {
      const rows = await db.query(FIND_BUDGET_CATEGORY_SQL, [userId, name]);
      return rows.length > 0;
    },
    async insertBudgetCategory(input) {
      const rows = await db.query(INSERT_BUDGET_CATEGORY_SQL, [userId, input.name]);
      return rows.length > 0;
    },
    async upsertCategory(category, input, startMonth) {
      const [row] = z
        .array(categoryBudgetRowSchema)
        .parse(
          await db.query(UPSERT_CATEGORY_SQL, [
            userId,
            category,
            formatCentsToDecimal(input.limitCents),
            input.carryoverWindowMonths,
            input.reserveMode,
            startMonth,
          ]),
        );
      if (row === undefined) throw new Error('INSERT INTO "category_budget" returned no row');
      return row;
    },
  };
}

function parseSettings(rows: Record<string, unknown>[]): BudgetSettings[] {
  return z.array(budgetSettingsRowSchema).parse(rows);
}

export async function listBudgetOwnerIds(db: Db): Promise<string[]> {
  const rows = z.array(ownerRowSchema).parse(await db.query(OWNER_IDS_SQL));
  return rows.map((row) => row.user_id);
}

const reserveRowSchema = z.object({ reserve_balance: centsField() });
const amountRowSchema = z.object({ amount: centsField() });
const previousOverspendRowSchema = z.object({
  category_budget_id: z.uuid(),
  period_month: z.string(),
  amount: centsField(),
});

function overspendKey(categoryBudgetId: string, periodMonth: string): string {
  return `${categoryBudgetId}|${periodMonth}`;
}

function seedFirstOrderOf(column: string): string {
  return `CASE ${column} WHEN 'food' THEN 1 WHEN 'transport' THEN 2 WHEN 'housing' THEN 3 ELSE 4 END`;
}
const movementRowSchema = z.object({ amount: centsField() });
const coveredRowSchema = z.object({ category_budget_id: z.uuid(), amount: centsField() });
const ownerRowSchema = z.object({ user_id: z.uuid() });

const SETTINGS_COLUMNS = `period_start_day, reserve_balance`;
const FIND_SETTINGS_SQL = `SELECT ${SETTINGS_COLUMNS} FROM budget WHERE user_id = $1`;
const UPSERT_PERIOD_SQL = `INSERT INTO budget (user_id, period_start_day) VALUES ($1, $2)
  ON CONFLICT (user_id) DO UPDATE SET period_start_day = EXCLUDED.period_start_day, updated_at = now()
  RETURNING ${SETTINGS_COLUMNS}`;
const OWNER_IDS_SQL = `SELECT DISTINCT user_id FROM category_budget`;

const CATEGORY_COLUMNS = `id, category, limit_amount, carryover_window_months, reserve_mode, to_char(start_month, 'YYYY-MM-DD') AS start_month`;
const LIST_CATEGORIES_SQL = `SELECT ${CATEGORY_COLUMNS} FROM category_budget WHERE user_id = $1 ORDER BY ${seedFirstOrderOf("category")}, category`;
const ENSURE_DEFAULT_BUDGET_CATEGORIES_SQL = `INSERT INTO budget_category (user_id, name, position)
  VALUES ($1, 'food', 1), ($1, 'transport', 2), ($1, 'housing', 3)
  ON CONFLICT (user_id, name) DO NOTHING`;
const LIST_BUDGET_CATEGORIES_SQL = `SELECT name FROM budget_category WHERE user_id = $1 ORDER BY ${seedFirstOrderOf("name")}, name`;
const FIND_BUDGET_CATEGORY_SQL = `SELECT name FROM budget_category WHERE user_id = $1 AND name = $2`;
const INSERT_BUDGET_CATEGORY_SQL = `INSERT INTO budget_category (user_id, name, position)
  SELECT $1::uuid, $2::varchar, COALESCE(MAX(position), 0) + 1 FROM budget_category WHERE user_id = $1::uuid
  ON CONFLICT (user_id, name) DO NOTHING RETURNING name`;
const UPSERT_CATEGORY_SQL = `INSERT INTO category_budget (user_id, category, limit_amount, carryover_window_months, reserve_mode, start_month)
  VALUES ($1, $2, $3, $4, $5, $6)
  ON CONFLICT (user_id, category) DO UPDATE SET limit_amount = EXCLUDED.limit_amount,
    carryover_window_months = EXCLUDED.carryover_window_months, reserve_mode = EXCLUDED.reserve_mode, updated_at = now()
  RETURNING ${CATEGORY_COLUMNS}`;

const INSERT_SURPLUS_SQL = `INSERT INTO reserve_movement (user_id, category_budget_id, period_month, type, amount)
  VALUES ($1, $2, $3, 'surplus_inflow', $4)
  ON CONFLICT (category_budget_id, period_month, type) DO NOTHING RETURNING id`;
const ADD_TO_RESERVE_SQL = `INSERT INTO budget (user_id, reserve_balance) VALUES ($1, $2)
  ON CONFLICT (user_id) DO UPDATE SET reserve_balance = budget.reserve_balance + EXCLUDED.reserve_balance, updated_at = now()`;
const LOCK_RESERVE_SQL = `SELECT reserve_balance FROM budget WHERE user_id = $1 FOR UPDATE`;
const PREVIOUS_OVERSPEND_SQL = `SELECT amount FROM reserve_movement
  WHERE user_id = $1 AND category_budget_id = $2 AND period_month = $3 AND type = 'overspend_outflow'`;
const COVERED_OVERSPEND_SQL = `SELECT category_budget_id, amount FROM reserve_movement
  WHERE user_id = $1 AND period_month = $2 AND type = 'overspend_outflow'`;
const UPSERT_OVERSPEND_SQL = `INSERT INTO reserve_movement (user_id, category_budget_id, period_month, type, amount)
  VALUES ($1, $2, $3, 'overspend_outflow', $4)
  ON CONFLICT (category_budget_id, period_month, type) DO UPDATE SET amount = EXCLUDED.amount`;
const LIST_RESERVE_MOVEMENTS_SQL = `SELECT m.id, m.type, to_char(m.period_month, 'YYYY-MM-DD') AS period_month, c.category, m.amount
  FROM reserve_movement m
  JOIN category_budget c ON c.id = m.category_budget_id AND c.user_id = m.user_id
  WHERE m.user_id = $1
  ORDER BY m.period_month DESC, ${seedFirstOrderOf("c.category")}, c.category, m.type`;
const SUBTRACT_FROM_RESERVE_SQL = `UPDATE budget SET reserve_balance = reserve_balance - $2, updated_at = now() WHERE user_id = $1`;
const BATCH_SURPLUS_INSERT_SQL = `INSERT INTO reserve_movement (user_id, category_budget_id, period_month, type, amount) VALUES`;
const BATCH_SURPLUS_CONFLICT_SQL = `ON CONFLICT (category_budget_id, period_month, type) DO NOTHING RETURNING amount`;
const BATCH_OVERSPEND_INSERT_SQL = `INSERT INTO reserve_movement (user_id, category_budget_id, period_month, type, amount) VALUES`;
const BATCH_OVERSPEND_CONFLICT_SQL = `ON CONFLICT (category_budget_id, period_month, type) DO UPDATE SET amount = EXCLUDED.amount`;
const PREVIOUS_OVERSPEND_BATCH_SQL = `SELECT category_budget_id, to_char(period_month, 'YYYY-MM-DD') AS period_month, amount FROM reserve_movement
  WHERE user_id = $1 AND type = 'overspend_outflow' AND category_budget_id = ANY($2::uuid[]) AND period_month = ANY($3::date[])`;
