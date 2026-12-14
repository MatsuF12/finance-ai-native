import { SignJWT } from "jose";
import { createPgliteDb, migrate } from "@/infra/db";
import { createMemoryObjectStorage } from "@/infra/storage";
import { createApp, createContainer } from "@/app";
import type { Clock } from "@/shared/types";

// Every test runs on this day unless it asks for another one (dates before it are past, dates after it are future).
export const DEFAULT_TODAY = "2026-12-01";

export const TEST_JWT_SECRET = "test-only-secret-with-more-than-32-characters";
export const TEST_WORKER_SECRET = "test-only-worker-secret";
export const USER_A = "11111111-1111-4111-8111-111111111111";
export const USER_B = "22222222-2222-4222-8222-222222222222";

export interface TokenOptions {
  secret?: string;
  audience?: string;
  expiresInSeconds?: number | null; // null omits exp
}

export interface FixedClock extends Clock {
  set(day: string): void;
}

export function createFixedClock(day: string): FixedClock {
  let current = day;
  return {
    today: () => current,
    set: (next) => {
      current = next;
    },
  };
}

export async function createTestApp(options: { today?: string } = {}) {
  const db = createPgliteDb();
  await migrate(db);
  const storage = createMemoryObjectStorage();
  const clock = createFixedClock(options.today ?? DEFAULT_TODAY);
  const app = createApp(
    createContainer({ db, jwtSecret: TEST_JWT_SECRET, storage, clock, workerSecret: TEST_WORKER_SECRET }),
  );
  return { app, db, storage, clock };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;

export function signToken(userId: string, email: string, options: TokenOptions = {}) {
  const { secret = TEST_JWT_SECRET, audience = "authenticated", expiresInSeconds = 3600 } = options;
  const now = Math.floor(Date.now() / 1000);
  const token = new SignJWT({ email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setAudience(audience)
    .setIssuedAt(now);
  if (expiresInSeconds !== null) token.setExpirationTime(now + expiresInSeconds);

  return token.sign(new TextEncoder().encode(secret));
}

export function tokenFor(userId: string): Promise<string> {
  return signToken(userId, userId === USER_A ? "a@example.com" : "b@example.com");
}

export async function callApi(testApp: TestApp, userId: string, method: string, path: string, body?: unknown) {
  return testApp.app.request(path, {
    method,
    headers: { Authorization: `Bearer ${await tokenFor(userId)}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export async function countRows(testApp: TestApp, table: CountedTable): Promise<number> {
  const [row] = await testApp.db.query(`SELECT count(*)::int AS n FROM ${table}`);
  return Number(row?.n);
}

type CountedTable =
  "card" | '"transaction"' | "pdf_import" | "pdf_import_line" | "category_history" | "installment_plan" | "installment";

export function cardPayload(overrides: Record<string, unknown> = {}) {
  return { name: "Cartão", closing_day: 3, due_day: 10, ...overrides };
}

export function correctionPayload(overrides: Record<string, unknown> = {}) {
  return {
    type: "correction",
    description: "Ajuste de saldo",
    amount: "100.00",
    purchase_date: "2026-11-05",
    competence_month: "2026-11-01",
    ...overrides,
  };
}

export async function createAccountFor(testApp: TestApp, userId: string): Promise<string> {
  const response = await callApi(testApp, userId, "POST", "/accounts", { name: "Conta corrente" });
  return ((await response.json()) as { id: string }).id;
}

// Each category budget starts at its creation month. Tests that need earlier months backdate it.
export async function backdateBudgetStart(testApp: TestApp, userId: string, startMonth: string): Promise<void> {
  await testApp.db.query(`UPDATE category_budget SET start_month = $2 WHERE user_id = $1`, [userId, startMonth]);
}

// The reserve has no endpoint yet (FS-37 movements are open). Tests set the balance directly.
// The period call creates the budget row through the API, so the user row and the FK exist.
export async function setReserveBalance(testApp: TestApp, userId: string, amount: string): Promise<void> {
  await callApi(testApp, userId, "PUT", "/budget/period", { start_day: 1 });
  await testApp.db.query(`UPDATE budget SET reserve_balance = $2 WHERE user_id = $1`, [userId, amount]);
}

// The worker cron calls this route with the shared secret, not a user token.
export async function closeBudgets(testApp: TestApp, secret = TEST_WORKER_SECRET) {
  return testApp.app.request("/budget/close", { method: "POST", headers: { "x-worker-secret": secret } });
}

export async function postCorrectionFor(testApp: TestApp, userId: string, overrides: Record<string, unknown>) {
  return callApi(testApp, userId, "POST", "/transactions", correctionPayload(overrides));
}

export async function dashboardFor(testApp: TestApp, userId: string, competenceMonth: string) {
  const response = await callApi(testApp, userId, "GET", `/dashboard?competence_month=${competenceMonth}`);
  return (await response.json()) as DashboardBody;
}

export interface DashboardBody {
  spend_left: string;
  month_total: string;
  carryover: string;
  commitments_total: string;
  reserve_balance: string;
  transactions: { id: string; type: string; category: string | null; amount: string }[];
  commitments: { id: string; status: string; amount: string; planned_date: string; number: number; count: number }[];
  categories: {
    category: string;
    limit: string;
    carryover: string;
    spent: string;
    available: string;
    remaining: string;
    overrun: { amount: string; origin: string; alert: boolean };
    pace: { spent_to_date: string; elapsed_days: number; total_days: number; projected: string; warning: boolean };
  }[];
}

export function categoryOf(dashboard: DashboardBody, category: string) {
  const position = dashboard.categories.find((item) => item.category === category);
  if (position === undefined) throw new Error(`${category} budget missing from dashboard`);
  return position;
}
