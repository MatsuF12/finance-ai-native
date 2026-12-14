import { z } from "zod";
import type { Db } from "@/infra/db";
import type { BudgetRepository } from "@/domains/finance/ports/budget-repository.port";
import {
  budgetSettingsRowSchema,
  categoryBudgetRowSchema,
  type BudgetSettings,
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
    // Returns false when this period already closed for the category, so a window moves to the reserve once (FS-04).
    // The movement and the reserve credit are one transaction.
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
    // The reserve share of one category's overspend in one period (FS-37). The reserve row is locked, so two
    // closes cannot draw the same money. The movement holds the share, so a repeated close changes nothing.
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
    async coveredOverspend(periodMonth) {
      const rows = z.array(coveredRowSchema).parse(await db.query(COVERED_OVERSPEND_SQL, [userId, periodMonth]));
      return new Map(rows.map((row) => [row.category_budget_id, row.amount]));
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

// Read by the budget close, which runs for every user. It returns ids only and no tenant data.
export async function listBudgetOwnerIds(db: Db): Promise<string[]> {
  const rows = z.array(ownerRowSchema).parse(await db.query(OWNER_IDS_SQL));
  return rows.map((row) => row.user_id);
}

const reserveRowSchema = z.object({ reserve_balance: centsField() });
const movementRowSchema = z.object({ amount: centsField() });
const coveredRowSchema = z.object({ category_budget_id: z.uuid(), amount: centsField() });
const ownerRowSchema = z.object({ user_id: z.uuid() });

const SETTINGS_COLUMNS = `period_start_day, reserve_balance`;
const FIND_SETTINGS_SQL = `SELECT ${SETTINGS_COLUMNS} FROM budget WHERE user_id = $1`;
const UPSERT_PERIOD_SQL = `INSERT INTO budget (user_id, period_start_day) VALUES ($1, $2)
  ON CONFLICT (user_id) DO UPDATE SET period_start_day = EXCLUDED.period_start_day, updated_at = now()
  RETURNING ${SETTINGS_COLUMNS}`;
const OWNER_IDS_SQL = `SELECT DISTINCT user_id FROM category_budget`;

// Limits are stored in cents. Money is formatted only at the HTTP edge.
const CATEGORY_COLUMNS = `id, category, limit_amount, carryover_window_months, reserve_mode, to_char(start_month, 'YYYY-MM-DD') AS start_month`;
const LIST_CATEGORIES_SQL = `SELECT ${CATEGORY_COLUMNS} FROM category_budget WHERE user_id = $1 ORDER BY category`;
// start_month is set on creation only, from the clock; a later save keeps the original start.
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
const SUBTRACT_FROM_RESERVE_SQL = `UPDATE budget SET reserve_balance = reserve_balance - $2, updated_at = now() WHERE user_id = $1`;
