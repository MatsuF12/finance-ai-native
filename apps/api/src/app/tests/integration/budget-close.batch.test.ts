import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  backdateBudgetStart,
  createTestApp,
  signToken,
  type TestApp,
} from "@/app/tests/support/test-app.support";
import {
  createBudgetCloseService,
  createBudgetRepository,
  createBudgetService,
  listBudgetOwnerIds,
} from "@/domains/finance";
import type { Db } from "@/infra/db";

const USERS = 10;
const MONTHS = 12;
const CATEGORIES = [
  { name: "food", limitCents: 50000, windowMonths: 1 },
  { name: "transport", limitCents: 30000, windowMonths: 2 },
  { name: "housing", limitCents: 40000, windowMonths: 1 },
] as const;

const GOLDEN_QUERIES_PER_CLOSE = 80;
const GOLDEN_SNAPSHOT_SHA256 = "9b42b9795f0dff238439296dfd0eedb9e576dcf792ed40fe51d0320069423092";

describe("budget close: batched writes keep the same balances and run a fixed number of queries", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp({ today: "2027-01-01" });
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("10 users x 12 months: same reserve balances and movements, bounded query count, idempotent", async () => {
    await seedHistory();

    const counted = countingDb(testApp.db);
    const budgets = createBudgetService({
      repositoryFor: (userId) => createBudgetRepository(counted.db, userId),
      clock: testApp.clock,
    });
    const close = createBudgetCloseService({
      ownerIds: () => listBudgetOwnerIds(testApp.db),
      budgets,
      transactions: testApp.container.transactions,
      clock: testApp.clock,
    });

    counted.reset();
    const first = await close.closeAll();
    const queries = counted.count();
    const afterFirst = await snapshot();

    const second = await close.closeAll();
    const afterSecond = await snapshot();

    console.info(JSON.stringify({ budgetQueriesPerClose: queries, movements: afterFirst.movements, sha256: afterFirst.sha256 }));

    expect(first.ok && first.value).toEqual({ processed: USERS, failed: 0 });
    expect(second.ok && second.value).toEqual({ processed: USERS, failed: 0 });
    expect(afterSecond).toEqual(afterFirst);
    expect(afterFirst.sha256).toBe(GOLDEN_SNAPSHOT_SHA256);
    expect(queries).toBe(GOLDEN_QUERIES_PER_CLOSE);
  });

  async function api(userId: string, method: string, path: string, body?: unknown) {
    const token = await signToken(userId, `${userId}@example.com`);
    return testApp.app.request(path, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  async function seedHistory(): Promise<void> {
    for (let user = 0; user < USERS; user++) {
      const userId = userIdOf(user);
      const account = await api(userId, "POST", "/accounts", { name: "Conta corrente" });
      const accountId = ((await account.json()) as { id: string }).id;
      await api(userId, "PUT", "/budget/period", { start_day: 1 });
      await testApp.db.query(`UPDATE budget SET reserve_balance = $2 WHERE user_id = $1`, [userId, "150.00"]);
      for (const category of CATEGORIES) {
        await api(userId, "PUT", `/budget/categories/${category.name}`, {
          limit: reais(category.limitCents),
          carryover_window_months: category.windowMonths,
          reserve_mode: "automatic",
        });
      }
      await backdateBudgetStart(testApp, userId, "2026-01-01");
      for (let month = 1; month <= MONTHS; month++) {
        const competence = `2026-${String(month).padStart(2, "0")}-01`;
        for (const [index, category] of CATEGORIES.entries()) {
          const spendCents = 15000 + ((user * 131 + month * 71 + index * 97) % 50000);
          await api(userId, "POST", "/transactions", {
            type: "correction",
            description: "Ajuste de saldo",
            amount: `-${reais(spendCents)}`,
            category: category.name,
            account_id: accountId,
            purchase_date: `${competence.slice(0, 8)}10`,
            competence_month: competence,
          });
        }
      }
    }
  }

  async function snapshot(): Promise<{ sha256: string; movements: number }> {
    const balances = await testApp.db.query(`SELECT user_id, reserve_balance FROM budget ORDER BY user_id`);
    const movements = await testApp.db.query(
      `SELECT m.user_id, c.category, to_char(m.period_month, 'YYYY-MM-DD') AS period_month, m.type, m.amount
       FROM reserve_movement m JOIN category_budget c ON c.id = m.category_budget_id AND c.user_id = m.user_id
       ORDER BY m.user_id, CASE c.category WHEN 'food' THEN 1 WHEN 'transport' THEN 2 WHEN 'housing' THEN 3 ELSE 4 END, c.category, m.period_month, m.type`,
    );
    const sha256 = createHash("sha256").update(JSON.stringify({ balances, movements })).digest("hex");
    return { sha256, movements: movements.length };
  }
});

function userIdOf(index: number): string {
  return `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
}

function reais(cents: number): string {
  return `${Math.trunc(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

function countingDb(db: Db): { db: Db; count(): number; reset(): void } {
  let total = 0;
  const wrap = (target: Db): Db => ({
    query(sql, params) {
      total++;
      return target.query(sql, params);
    },
    exec(sql) {
      total++;
      return target.exec(sql);
    },
    withTransaction(work) {
      total++;
      return target.withTransaction((tx) => work(wrap(tx)));
    },
  });
  return { db: wrap(db), count: () => total, reset: () => (total = 0) };
}