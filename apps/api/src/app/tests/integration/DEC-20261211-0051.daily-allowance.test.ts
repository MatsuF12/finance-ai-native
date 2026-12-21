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

const TODAY = "2026-12-05";
const DECEMBER = "2026-12-01";

describe("DEC-20261211-0051: daily figure, how much can I spend today", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp({ today: TODAY });
    accountId = await createAccountFor(testApp, USER_A);
    await postCorrectionFor(testApp, USER_A, {
      amount: "1000.00",
      account_id: accountId,
      purchase_date: "2026-12-01",
    });
    await postCorrectionFor(testApp, USER_A, {
      amount: "-100.00",
      account_id: accountId,
      purchase_date: "2026-12-02",
    });
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("divides the projected balance by the days left, rounded down to the cent", async () => {
    expect(await dailyAllowance(DECEMBER)).toBe("33.33");
  });

  it("subtracts a purchase on a card with no account, which the projected balance does not hold", async () => {
    const cardId = await createCard();
    await postCorrectionFor(testApp, USER_A, {
      amount: "-50.00",
      card_id: cardId,
      statement_period: "2026-11-04",
      purchase_date: "2026-12-03",
    });

    expect(await dailyAllowance(DECEMBER)).toBe("31.48");
  });

  it("does not subtract a purchase of a closed cycle on a linked card a second time", async () => {
    const cardId = await createCard(accountId);
    await postCorrectionFor(testApp, USER_A, {
      amount: "-40.00",
      card_id: cardId,
      statement_period: "2026-11-04",
      purchase_date: "2026-12-03",
    });

    expect(await dailyAllowance(DECEMBER)).toBe("31.85");
  });

  it("subtracts a planned installment due by today when it has no card", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/installments", {
      description: "Compra parcelada",
      card_id: null,
      total_amount: "-300.00",
      installment_count: 1,
      first_planned_date: "2026-12-02",
    });
    expect(response.status).toBe(201);

    expect(await dailyAllowance(DECEMBER)).toBe("22.22");
  });

  it("is null when today is outside the requested period", async () => {
    expect(await dailyAllowance("2026-11-01")).toBeNull();
  });

  async function dailyAllowance(competenceMonth: string): Promise<string | null> {
    const response = await callApi(testApp, USER_A, "GET", `/dashboard?competence_month=${competenceMonth}`);
    return ((await response.json()) as { daily_allowance: string | null }).daily_allowance;
  }

  async function createCard(linkToAccountId?: string): Promise<string> {
    const response = await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ closing_day: 3 }));
    const { id } = (await response.json()) as { id: string };
    if (linkToAccountId !== undefined) {
      await callApi(testApp, USER_A, "PATCH", `/cards/${id}`, { account_id: linkToAccountId });
    }
    return id;
  }
});
