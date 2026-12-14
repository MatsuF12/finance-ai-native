import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  createAccountFor,
  createTestApp,
  categoryOf,
  dashboardFor,
  postCorrectionFor,
  USER_A,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-36: budget period, calendar by default and user-customizable", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("defaults the period to start on day 1", async () => {
    const budget = (await (await callApi(testApp, USER_A, "GET", "/budget")).json()) as {
      period: { start_day: number };
    };

    expect(budget.period).toMatchObject({ start_day: 1 });
  });

  it("saves a custom period that starts on day 5 for the user", async () => {
    const put = await callApi(testApp, USER_A, "PUT", "/budget/period", { start_day: 5 });
    const budget = (await (await callApi(testApp, USER_A, "GET", "/budget")).json()) as {
      period: { start_day: number };
    };

    expect(put.status).toBe(200);
    expect(budget.period).toMatchObject({ start_day: 5 });
  });

  it("rejects a day outside 1 to 31 and keeps the saved period", async () => {
    await callApi(testApp, USER_A, "PUT", "/budget/period", { start_day: 5 });

    const response = await callApi(testApp, USER_A, "PUT", "/budget/period", { start_day: 0 });
    const budget = (await (await callApi(testApp, USER_A, "GET", "/budget")).json()) as {
      period: { start_day: number };
    };

    expect(response.status).toBe(400);
    expect(budget.period.start_day).toBe(5);
  });
});

describe("FS-36: category reset follows the budget period", () => {
  let testApp: TestApp;
  let accountId: string;

  beforeEach(async () => {
    testApp = await createTestApp({ today: "2026-12-05" });
    accountId = await createAccountFor(testApp, USER_A);
    await callApi(testApp, USER_A, "PUT", "/budget/categories/food", { limit: "100.00" });
    await postCorrectionFor(testApp, USER_A, {
      amount: "-80.00",
      category: "food",
      account_id: accountId,
      purchase_date: "2026-12-04",
      competence_month: "2026-12-01",
    });
    await postCorrectionFor(testApp, USER_A, {
      amount: "-30.00",
      category: "food",
      account_id: accountId,
      purchase_date: "2026-12-05",
      competence_month: "2026-12-01",
    });
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("counts both December purchases on the default calendar period", async () => {
    const food = categoryOf(await dashboardFor(testApp, USER_A, "2026-12-01"), "food");

    expect(food.spent).toBe("110.00");
  });

  it("a period from day 5 resets on day 5, so the purchase of day 4 belongs to the previous period", async () => {
    await callApi(testApp, USER_A, "PUT", "/budget/period", { start_day: 5 });

    const food = categoryOf(await dashboardFor(testApp, USER_A, "2026-12-01"), "food");

    expect(food.spent).toBe("30.00");
    expect(food.remaining).toBe("70.00");
  });

  it("FS-36 negative test: a period from day 5 does not reset on day 1", async () => {
    await callApi(testApp, USER_A, "PUT", "/budget/period", { start_day: 5 });

    const food = categoryOf(await dashboardFor(testApp, USER_A, "2026-12-01"), "food");

    expect(food.spent).not.toBe("110.00");
  });
});
