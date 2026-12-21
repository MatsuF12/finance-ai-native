import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from "jose";
import { createPgliteDb, migrate } from "@/infra/db";
import { createMemoryObjectStorage } from "@/infra/storage";
import type { IndexerDeps } from "@/domains/rag";
import { createApp, createContainer } from "@/app";
import { createTransferBodySchema } from "@/domains/finance";
import type { Clock, ExtractSource, Perf } from "@/shared/types";
import { createFakeInference, type FakeInference } from "@/app/tests/support/inference.support";

export const DEFAULT_TODAY = "2026-12-01";

const signingKeys = await generateKeyPair("ES256");
export const TEST_JWT_KEYS = createLocalJWKSet({ keys: [await exportJWK(signingKeys.publicKey)] });
export const TEST_JWT_ISSUER = "https://test-project.supabase.co/auth/v1";
export const TEST_CRON_SECRET = "test-only-cron-secret";
export const TEST_WEB_ORIGIN = "http://localhost:3000";
export const USER_A = "11111111-1111-4111-8111-111111111111";
export const USER_B = "22222222-2222-4222-8222-222222222222";

export interface TokenOptions {
  secret?: string;
  issuer?: string;
  audience?: string;
  expiresInSeconds?: number | null;
  hmacSecret?: string;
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

export async function createTestApp(
  options: {
    today?: string;
    inference?: FakeInference;
    extractSource?: ExtractSource;
    perf?: Perf;
    documentRag?: IndexerDeps;
  } = {},
) {
  const db = createPgliteDb();
  await migrate(db);
  const storage = createMemoryObjectStorage();
  const clock = createFixedClock(options.today ?? DEFAULT_TODAY);
  const inference = options.inference ?? createFakeInference();
  const container = createContainer({
    db,
    jwtKeys: TEST_JWT_KEYS,
    jwtIssuer: TEST_JWT_ISSUER,
    storage,
    clock,
    inference,
    cronSecret: TEST_CRON_SECRET,
    webOrigin: TEST_WEB_ORIGIN,
    extractSource: options.extractSource,
    perf: options.perf,
    documentRag: options.documentRag,
  });
  const app = createApp(container);
  return { app, db, storage, clock, container, inference };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;

export function signToken(userId: string, email: string, options: TokenOptions = {}) {
  const { hmacSecret, audience = "authenticated", issuer = TEST_JWT_ISSUER, expiresInSeconds = 3600 } = options;
  const now = Math.floor(Date.now() / 1000);
  const token = new SignJWT({ email }).setSubject(userId).setAudience(audience).setIssuer(issuer).setIssuedAt(now);
  if (expiresInSeconds !== null) token.setExpirationTime(now + expiresInSeconds);
  if (hmacSecret !== undefined) {
    return token.setProtectedHeader({ alg: "HS256" }).sign(new TextEncoder().encode(hmacSecret));
  }

  return token.setProtectedHeader({ alg: "ES256" }).sign(signingKeys.privateKey);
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
  | "card"
  | '"transaction"'
  | "transfer"
  | "pdf_import"
  | "pdf_import_line"
  | "category_history"
  | "installment_plan"
  | "installment"
  | "statement";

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

export async function createAccountFor(testApp: TestApp, userId: string, name = "Conta corrente"): Promise<string> {
  const response = await callApi(testApp, userId, "POST", "/accounts", { name });
  return ((await response.json()) as { id: string }).id;
}

export async function backdateBudgetStart(testApp: TestApp, userId: string, startMonth: string): Promise<void> {
  await testApp.db.query(`UPDATE category_budget SET start_month = $2 WHERE user_id = $1`, [userId, startMonth]);
}

export async function setReserveBalance(testApp: TestApp, userId: string, amount: string): Promise<void> {
  await callApi(testApp, userId, "PUT", "/budget/period", { start_day: 1 });
  await testApp.db.query(`UPDATE budget SET reserve_balance = $2 WHERE user_id = $1`, [userId, amount]);
}

export async function closeBudgets(testApp: TestApp, secret = TEST_CRON_SECRET) {
  return testApp.app.request("/budget/close", { method: "POST", headers: { "x-cron-secret": secret } });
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

export function transferLegPayload(overrides: Record<string, unknown> = {}) {
  return {
    direction: "out",
    description: "Transferência",
    amount: "500.00",
    purchase_date: "2026-11-05",
    ...overrides,
  };
}

export function transferLegInput(overrides: Record<string, unknown> = {}) {
  return createTransferBodySchema.parse(transferLegPayload(overrides));
}

export async function postTransferLeg(testApp: TestApp, userId: string, overrides: Record<string, unknown> = {}) {
  const result = await testApp.container.transfers.register(userId, transferLegInput(overrides));
  if (!result.ok) throw new Error(`transfer leg refused: ${result.error}`);
  return result.value;
}

export async function runTransferPairing(testApp: TestApp, userId: string): Promise<number> {
  const response = await callApi(testApp, userId, "POST", "/transfers/pairing");
  return ((await response.json()) as { pairs: number }).pairs;
}

export interface TransferBody {
  id: string;
  type: "internal" | "external" | null;
  status: "pending" | "matched" | "confirmed";
  classification_origin: "inferred" | "manual" | "pending";
  amount: string;
  outflow_transaction_id: string | null;
  inflow_transaction_id: string | null;
}

export async function listTransfersFor(testApp: TestApp, userId: string): Promise<TransferBody[]> {
  return (await (await callApi(testApp, userId, "GET", "/transfers")).json()) as TransferBody[];
}

export async function balanceOf(testApp: TestApp, userId: string, accountId: string): Promise<string> {
  const response = await callApi(testApp, userId, "GET", `/accounts/${accountId}`);
  return ((await response.json()) as { actual_balance: string }).actual_balance;
}

export async function projectedBalanceOf(testApp: TestApp, userId: string, accountId: string): Promise<string> {
  const response = await callApi(testApp, userId, "GET", `/accounts/${accountId}`);
  return ((await response.json()) as { projected_balance: string }).projected_balance;
}

export async function monthTransactionsFor(testApp: TestApp, userId: string, competenceMonth: string) {
  const response = await callApi(testApp, userId, "GET", `/transactions?competence_month=${competenceMonth}`);
  return (await response.json()) as { total: string; transactions: { type: string }[] };
}
