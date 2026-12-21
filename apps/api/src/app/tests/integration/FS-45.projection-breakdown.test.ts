import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  cardPayload,
  createAccountFor,
  createTestApp,
  postCorrectionFor,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

interface ProjectionBody {
  real_balance: string;
  cards: { card_id: string; name: string; debt: string }[];
  projected_balance: string;
}

describe("FS-45: the account projection breaks down into real balance and linked card debt", () => {
  let testApp: TestApp;
  let accountId: string;
  let cardId: string;

  beforeEach(async () => {
    testApp = await createTestApp({ today: "2026-12-05" });
    accountId = await createAccountFor(testApp, USER_A, "Conta Caixa");
    cardId = await createCard("Visa Caixa");
    await callApi(testApp, USER_A, "PATCH", `/cards/${cardId}`, { account_id: accountId });
    await postCorrectionFor(testApp, USER_A, {
      amount: "1000.00",
      account_id: accountId,
      purchase_date: "2026-12-01",
    });
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("sums the closed unpaid cycle and the open cycle, and leaves a later cycle out", async () => {
    await purchase("-40.00", "2026-12-03", "2026-11-04");
    await purchase("-25.00", "2026-12-10", "2026-12-04");
    await declareLaterInstallment();

    const breakdown = await projectionOf(accountId);

    expect(breakdown.real_balance).toBe("1000.00");
    expect(breakdown.cards).toEqual([{ card_id: cardId, name: "Visa Caixa", debt: "-65.00" }]);
    expect(breakdown.projected_balance).toBe("935.00");
  });

  it("the breakdown equals the projected balance stored on the account", async () => {
    await purchase("-40.00", "2026-12-03", "2026-11-04");

    const breakdown = await projectionOf(accountId);
    const account = (await (await callApi(testApp, USER_A, "GET", `/accounts/${accountId}`)).json()) as {
      projected_balance: string;
    };

    expect(account.projected_balance).toBe(breakdown.projected_balance);
  });

  it("FS-45 negative test: an unknown account has no breakdown", async () => {
    const response = await callApi(testApp, USER_A, "GET", `/accounts/00000000-0000-4000-8000-000000000000/projection`);

    expect(response.status).toBe(404);
  });

  async function createCard(name: string): Promise<string> {
    const response = await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ name, closing_day: 3 }));
    return ((await response.json()) as { id: string }).id;
  }

  async function purchase(amount: string, purchaseDate: string, statementPeriod: string): Promise<void> {
    const response = await postCorrectionFor(testApp, USER_A, {
      amount,
      card_id: cardId,
      statement_period: statementPeriod,
      purchase_date: purchaseDate,
    });
    expect(response.status).toBe(201);
  }

  async function declareLaterInstallment(): Promise<void> {
    const response = await callApi(testApp, USER_A, "POST", "/installments", {
      description: "Parcela futura",
      card_id: cardId,
      total_amount: "-300.00",
      installment_count: 1,
      first_planned_date: "2027-02-10",
    });
    expect(response.status).toBe(201);
  }

  async function projectionOf(id: string): Promise<ProjectionBody> {
    const response = await callApi(testApp, USER_A, "GET", `/accounts/${id}/projection`);
    expect(response.status).toBe(200);
    return (await response.json()) as ProjectionBody;
  }
});
