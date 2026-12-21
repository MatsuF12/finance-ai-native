import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  cardPayload,
  createTestApp,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

interface PlanJson {
  plan_id: string;
  description: string;
  count: number;
  total: string;
  paid_count: number;
  remaining: string;
  next_due_date: string | null;
  installments: { number: number; amount: string; planned_date: string; actual_date: string | null; status: string }[];
}

describe("FS-39: installments linked to a card, with their open commitments", () => {
  let testApp: TestApp;
  let cardId: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    const card = (await (
      await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ closing_day: 3, due_day: 10 }))
    ).json()) as { id: string };
    cardId = card.id;
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("groups the card's plan with its settled count, open amount and next due date", async () => {
    const planId = await declarePlan("Geladeira", "-300.00", 3, "2026-12-10");
    await settleFirstInstallment(planId);

    const plans = await listPlans();

    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({
      description: "Geladeira",
      count: 3,
      total: "-300.00",
      paid_count: 1,
      remaining: "-200.00",
      next_due_date: "2027-01-10",
    });
    expect(plans[0]?.installments.map((installment) => installment.status)).toEqual(["paid", "planned", "planned"]);
    expect(plans[0]?.installments[0]).toMatchObject({ actual_date: "2026-12-10", planned_date: "2026-12-10" });
  });

  it("splits the total so the rows add up exactly to it", async () => {
    await declarePlan("Sofá", "-100.00", 3, "2026-12-10");

    const [plan] = await listPlans();
    const amounts = plan?.installments.map((installment) => installment.amount) ?? [];

    expect(amounts).toEqual(["-33.33", "-33.33", "-33.34"]);
    expect(plan?.remaining).toBe("-100.00");
  });

  it("FS-39 negative test: an installment never reaches a card that is not the user's", async () => {
    await declarePlan("Geladeira", "-300.00", 3, "2026-12-10");

    const response = await callApi(testApp, USER_B, "GET", `/cards/${cardId}/installments`);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "card-not-found" });
  });

  it("a card with no plan answers an empty list", async () => {
    expect(await listPlans()).toEqual([]);
  });

  async function declarePlan(description: string, totalAmount: string, count: number, firstDate: string) {
    const response = await callApi(testApp, USER_A, "POST", "/installments", {
      description,
      card_id: cardId,
      total_amount: totalAmount,
      installment_count: count,
      first_planned_date: firstDate,
    });
    expect(response.status).toBe(201);
    const [first] = (await response.json()) as { plan_id: string }[];
    return first?.plan_id ?? "";
  }

  async function settleFirstInstallment(planId: string) {
    const [row] = await testApp.db.query(`SELECT id FROM installment WHERE installment_plan_id = $1 AND number = 1`, [
      planId,
    ]);
    const response = await callApi(testApp, USER_A, "POST", "/transactions", {
      type: "normal",
      direction: "expense",
      description: "Geladeira parcela 1",
      amount: "100.00",
      purchase_date: "2026-12-10",
      competence_month: "2026-12-01",
      statement_period: "2026-12-04",
      card_id: cardId,
      installment_id: String(row?.id),
    });
    expect(response.status).toBe(201);
  }

  async function listPlans(): Promise<PlanJson[]> {
    const response = await callApi(testApp, USER_A, "GET", `/cards/${cardId}/installments`);
    return (await response.json()) as PlanJson[];
  }
});
