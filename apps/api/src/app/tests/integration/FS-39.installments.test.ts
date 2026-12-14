import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  cardPayload,
  countRows,
  createAccountFor,
  createTestApp,
  dashboardFor,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";
import { matchInstallmentLine, type InstallmentMatch } from "@/domains/finance";

interface InstallmentBody {
  id: string;
  plan_id: string;
  number: number;
  count: number;
  amount: string;
  planned_date: string;
  status: "planned" | "paid" | "orphan";
}

describe("FS-39: installments table and lifecycle", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("creates three planned rows linked to one group for a declaration of 3 installments of R$ 100", async () => {
    const rows = await declare({ total_amount: "-300.00", installment_count: 3, first_planned_date: "2026-12-10" });

    expect(rows).toHaveLength(3);
    expect(new Set(rows.map((row) => row.plan_id)).size).toBe(1);
    expect(rows.map((row) => row.status)).toEqual(["planned", "planned", "planned"]);
    expect(rows.map((row) => row.amount)).toEqual(["-100.00", "-100.00", "-100.00"]);
    expect(rows.map((row) => row.planned_date)).toEqual(["2026-12-10", "2027-01-10", "2027-02-10"]);
  });

  it("puts the rounding remainder on the last installment, so the parts add up to the total", async () => {
    const rows = await declare({ total_amount: "-100.00", installment_count: 3, first_planned_date: "2026-12-10" });

    expect(rows.map((row) => row.amount)).toEqual(["-33.33", "-33.33", "-33.34"]);
  });

  it("FS-39 negative test: a PDF line 'parcela 2 de 3' confirms the planned row and creates no transaction", async () => {
    const rows = await declare({ total_amount: "-300.00", installment_count: 3, first_planned_date: "2026-12-10" });

    const match = matchInstallmentLine("LOJA XYZ PARCELA 2 DE 3", rows);

    expect(match).toEqual<InstallmentMatch>({ kind: "confirm-planned", installmentId: rows[1]?.id ?? "" });
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("a PDF line with no planned installment becomes an orphan", async () => {
    const rows = await declare({ total_amount: "-300.00", installment_count: 3, first_planned_date: "2026-12-10" });

    expect(matchInstallmentLine("LOJA XYZ PARCELA 4 DE 6", rows)).toEqual({ kind: "orphan" });
    expect(matchInstallmentLine("ANTECIPADA LOJA XYZ", rows)).toEqual({ kind: "orphan" });
  });

  it("FS-39 negative test: a planned row past its due date is not an orphan without a PDF line", async () => {
    await declare({ total_amount: "-300.00", installment_count: 3, first_planned_date: "2026-12-10" });
    testApp.clock.set("2027-01-15");

    const statuses = (await listCommitments()).map((item) => [item.planned_date, item.status]);

    expect(statuses).toEqual([
      ["2026-12-10", "planned"],
      ["2027-01-10", "planned"],
      ["2027-02-10", "planned"],
    ]);
  });

  it("answers 404 when another user declares installments on this card", async () => {
    const card = (await (await callApi(testApp, USER_A, "POST", "/cards", cardPayload())).json()) as { id: string };

    const response = await callApi(testApp, USER_B, "POST", "/installments", {
      description: "Notebook",
      card_id: card.id,
      total_amount: "-100.00",
      installment_count: 1,
      first_planned_date: "2026-12-10",
    });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "card-not-found" });
  });

  it("answers 404 when another user settles this installment, and writes no purchase", async () => {
    const rows = await declare({ total_amount: "-100.00", installment_count: 1, first_planned_date: "2026-12-10" });
    const accountB = await createAccountFor(testApp, USER_B);

    const response = await callApi(testApp, USER_B, "POST", "/transactions", {
      type: "normal",
      direction: "expense",
      description: "Parcela de outro usuário",
      amount: "100.00",
      purchase_date: "2026-12-10",
      competence_month: "2026-12-01",
      account_id: accountB,
      installment_id: rows[0]?.id,
    });

    expect(response.status).toBe(404);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
  });

  it("keeps the purchase out when the settlement fails, so the installment stays planned", async () => {
    const accountId = await createAccountFor(testApp, USER_A);
    const rows = await declare({ total_amount: "-100.00", installment_count: 1, first_planned_date: "2026-12-10" });
    await testApp.db.exec(`CREATE FUNCTION refuse_settlement() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'settlement refused'; END; $$ LANGUAGE plpgsql;
      CREATE TRIGGER refuse_settlement BEFORE UPDATE ON installment FOR EACH ROW EXECUTE FUNCTION refuse_settlement();`);

    const response = await callApi(testApp, USER_A, "POST", "/transactions", {
      type: "normal",
      direction: "expense",
      description: "Parcela",
      amount: "100.00",
      purchase_date: "2026-12-10",
      competence_month: "2026-12-01",
      account_id: accountId,
      installment_id: rows[0]?.id,
    });

    expect(response.status).toBe(500);
    expect(await countRows(testApp, '"transaction"')).toBe(0);
    expect((await listCommitments()).map((item) => item.status)).toEqual(["planned"]);
  });

  it("drops a settled installment from the commitments list", async () => {
    const rows = await declare({ total_amount: "-300.00", installment_count: 3, first_planned_date: "2026-12-10" });
    await settle(rows[0]?.id ?? "", "2026-12-10");

    const commitments = await listCommitments();

    expect(commitments.map((item) => item.id)).not.toContain(rows[0]?.id);
  });

  it("FS-39 negative test: a settled installment is counted once, so the month's spend left does not move", async () => {
    const accountId = await createAccountFor(testApp, USER_A);
    const rows = await declare({ total_amount: "-100.00", installment_count: 1, first_planned_date: "2026-12-10" });
    const before = await dashboardFor(testApp, USER_A, "2026-12-01");

    const response = await callApi(testApp, USER_A, "POST", "/transactions", {
      type: "normal",
      direction: "expense",
      description: "Notebook parcela 1",
      amount: "100.00",
      purchase_date: "2026-12-10",
      competence_month: "2026-12-01",
      account_id: accountId,
      installment_id: rows[0]?.id,
    });
    const after = await dashboardFor(testApp, USER_A, "2026-12-01");

    expect(response.status).toBe(201);
    expect(before.spend_left).toBe("-100.00");
    expect(after.spend_left).toBe("-100.00");
    expect(after.commitments_total).toBe("0.00");
  });

  it("answers 409 when the installment is already settled", async () => {
    const accountId = await createAccountFor(testApp, USER_A);
    const rows = await declare({ total_amount: "-100.00", installment_count: 1, first_planned_date: "2026-12-10" });
    await settle(rows[0]?.id ?? "", "2026-12-10");

    const response = await callApi(testApp, USER_A, "POST", "/transactions", {
      type: "normal",
      direction: "expense",
      description: "Segunda vez",
      amount: "100.00",
      purchase_date: "2026-12-11",
      competence_month: "2026-12-01",
      account_id: accountId,
      installment_id: rows[0]?.id,
    });

    expect(response.status).toBe(409);
    expect(await countRows(testApp, '"transaction"')).toBe(1);
  });

  async function declare(body: Record<string, unknown>): Promise<InstallmentBody[]> {
    const response = await callApi(testApp, USER_A, "POST", "/installments", {
      description: "Notebook",
      card_id: null,
      ...body,
    });
    expect(response.status).toBe(201);
    return (await response.json()) as InstallmentBody[];
  }

  async function settle(installmentId: string, purchaseDate: string): Promise<void> {
    const accountId = await createAccountFor(testApp, USER_A);
    const response = await callApi(testApp, USER_A, "POST", "/transactions", {
      type: "normal",
      direction: "expense",
      description: "Parcela",
      amount: "100.00",
      purchase_date: purchaseDate,
      competence_month: "2026-12-01",
      account_id: accountId,
      installment_id: installmentId,
    });
    expect(response.status).toBe(201);
  }

  async function listCommitments(): Promise<InstallmentBody[]> {
    const response = await callApi(testApp, USER_A, "GET", "/commitments?competence_month=2026-12-01&horizon=all");
    return ((await response.json()) as { items: InstallmentBody[] }).items;
  }
});
