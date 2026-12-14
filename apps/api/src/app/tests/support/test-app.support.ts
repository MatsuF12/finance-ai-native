import { SignJWT } from "jose";
import { createPgliteDb, migrate } from "@/infra/db";
import { createMemoryObjectStorage } from "@/infra/storage";
import { createApp, createContainer } from "@/app";

export const TEST_JWT_SECRET = "test-only-secret-with-more-than-32-characters";
export const USER_A = "11111111-1111-4111-8111-111111111111";
export const USER_B = "22222222-2222-4222-8222-222222222222";

export interface TokenOptions {
  secret?: string;
  audience?: string;
  expiresInSeconds?: number | null; // null omits exp
}

export async function createTestApp() {
  const db = createPgliteDb();
  await migrate(db);
  const storage = createMemoryObjectStorage();
  const app = createApp(createContainer({ db, jwtSecret: TEST_JWT_SECRET, storage }));
  return { app, db, storage };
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

type CountedTable = "card" | '"transaction"' | "pdf_import" | "pdf_import_line" | "category_history";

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
