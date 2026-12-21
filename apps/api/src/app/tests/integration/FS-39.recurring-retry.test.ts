import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  countRows,
  createAccountFor,
  createTestApp,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

const CLIENT_KEY = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER_KEY = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

interface RowBody {
  id: string;
  plan_id: string;
  amount: string;
  planned_date: string;
  status: string;
}

describe("FS-39: a retry never writes a second plan or a second posting", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp({ today: "2026-12-01" });
    accountId = await createAccountFor(testApp, USER_A);
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("a retry with the same client key returns the rows of the plan already created", async () => {
    const first = await declare({ client_key: CLIENT_KEY });
    const retry = await declare({ client_key: CLIENT_KEY });

    expect(first.status).toBe(201);
    expect(retry.status).toBe(201);
    expect((await retry.json()) as RowBody[]).toEqual(await rowsOf(first));
    expect(await countRows(testApp, "installment_plan")).toBe(1);
    expect(await countRows(testApp, "installment")).toBe(6);
  });

  it("FS-39 negative test: the same key with other data is refused and writes nothing", async () => {
    await declare({ client_key: CLIENT_KEY });

    const changed = await declare({ client_key: CLIENT_KEY, total_amount: "-90.00" });

    expect(changed.status).toBe(409);
    expect(await countRows(testApp, "installment_plan")).toBe(1);
    expect(await countRows(testApp, "installment")).toBe(6);
  });

  it("a new client key is a new declaration, and a declaration without a key is never deduplicated", async () => {
    await declare({ client_key: CLIENT_KEY });
    await declare({ client_key: OTHER_KEY });
    await declare({});
    await declare({});

    expect(await countRows(testApp, "installment_plan")).toBe(4);
  });

  it("refuses a client key that is not a UUID", async () => {
    const response = await declare({ client_key: "not-a-uuid" });

    expect(response.status).toBe(400);
    expect(await countRows(testApp, "installment_plan")).toBe(0);
  });

  it("a launch of one recurring row posts once: the retry gets 409 and no second transaction", async () => {
    const [row] = (await (await declare({ client_key: CLIENT_KEY })).json()) as RowBody[];

    const posted = await postLaunch(row?.id ?? "");
    const retry = await postLaunch(row?.id ?? "");

    expect(posted.status).toBe(201);
    expect(retry.status).toBe(409);
    expect(await countRows(testApp, '"transaction"')).toBe(1);
  });

  function declare(overrides: Record<string, unknown>) {
    return callApi(testApp, USER_A, "POST", "/installments", {
      description: "Netflix",
      card_id: null,
      total_amount: "-60.00",
      installment_count: 6,
      first_planned_date: "2026-12-10",
      kind: "recurring",
      ...overrides,
    });
  }

  async function rowsOf(response: Response): Promise<RowBody[]> {
    return (await response.clone().json()) as RowBody[];
  }

  function postLaunch(installmentId: string) {
    return callApi(testApp, USER_A, "POST", "/transactions", {
      type: "normal",
      direction: "expense",
      description: "Netflix dezembro",
      amount: "10.00",
      purchase_date: "2026-12-10",
      competence_month: "2026-12-01",
      account_id: accountId,
      installment_id: installmentId,
    });
  }
});
