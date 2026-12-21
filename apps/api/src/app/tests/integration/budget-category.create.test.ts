import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { callApi, createTestApp, USER_A, USER_B, type TestApp } from "@/app/tests/support/test-app.support";

interface CategoryNamesBody {
  name: string;
}

interface OverviewBody {
  category_names: string[];
}

const SEEDED = ["food", "transport", "housing"];

describe("budget categories: create a custom category", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("creates a custom category with 201 and lists it after the initial ones", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/budget/categories", { name: "Combustível" });
    const names = (await (await callApi(testApp, USER_A, "GET", "/budget/categories")).json()) as CategoryNamesBody[];

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ name: "Combustível" });
    expect(names.map((item) => item.name)).toEqual([...SEEDED, "Combustível"]);
  });

  it("accepts a budget amount on the new category through the existing PUT", async () => {
    await callApi(testApp, USER_A, "POST", "/budget/categories", { name: "Combustível" });

    const put = await callApi(testApp, USER_A, "PUT", "/budget/categories/Combustível", { limit: "300.00" });
    const overview = (await (await callApi(testApp, USER_A, "GET", "/budget/overview?competence_month=2026-12-01")).json()) as {
      budget: { categories: { category: string; limit: string }[] };
      category_names: string[];
    };

    expect(put.status).toBe(200);
    expect(overview.budget.categories).toEqual([expect.objectContaining({ category: "Combustível", limit: "300.00" })]);
    expect(overview.category_names).toEqual([...SEEDED, "Combustível"]);
  });

  it("trims the name before saving it", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/budget/categories", { name: "  Lazer  " });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ name: "Lazer" });
  });

  it("rejects a name that already exists for the same user, including the initial ones", async () => {
    await callApi(testApp, USER_A, "POST", "/budget/categories", { name: "Combustível" });

    const duplicate = await callApi(testApp, USER_A, "POST", "/budget/categories", { name: "Combustível" });
    const seeded = await callApi(testApp, USER_A, "POST", "/budget/categories", { name: "food" });
    const names = (await (await callApi(testApp, USER_A, "GET", "/budget/categories")).json()) as CategoryNamesBody[];

    expect(duplicate.status).toBe(409);
    expect(seeded.status).toBe(409);
    expect(names.map((item) => item.name)).toEqual([...SEEDED, "Combustível"]);
  });

  it("lets another user create the same name, and keeps each user's list apart", async () => {
    await callApi(testApp, USER_A, "POST", "/budget/categories", { name: "Combustível" });

    const response = await callApi(testApp, USER_B, "POST", "/budget/categories", { name: "Combustível" });
    const namesOfB = (await (await callApi(testApp, USER_B, "GET", "/budget/categories")).json()) as CategoryNamesBody[];

    expect(response.status).toBe(201);
    expect(namesOfB.map((item) => item.name)).toEqual([...SEEDED, "Combustível"]);
  });

  it("rejects an empty name, a blank name and a name longer than 40 characters, and writes nothing", async () => {
    const empty = await callApi(testApp, USER_A, "POST", "/budget/categories", { name: "" });
    const blank = await callApi(testApp, USER_A, "POST", "/budget/categories", { name: "   " });
    const tooLong = await callApi(testApp, USER_A, "POST", "/budget/categories", { name: "a".repeat(41) });
    const names = (await (await callApi(testApp, USER_A, "GET", "/budget/categories")).json()) as CategoryNamesBody[];

    expect(empty.status).toBe(400);
    expect(blank.status).toBe(400);
    expect(tooLong.status).toBe(400);
    expect(names.map((item) => item.name)).toEqual(SEEDED);
  });

  it("accepts a name of exactly 40 characters", async () => {
    const name = "a".repeat(40);

    const response = await callApi(testApp, USER_A, "POST", "/budget/categories", { name });

    expect(response.status).toBe(201);
  });

  it("refuses a budget amount for a name the user never created", async () => {
    const response = await callApi(testApp, USER_A, "PUT", "/budget/categories/Combustível", { limit: "300.00" });

    expect(response.status).toBe(400);
  });

  it("does not seed another user's names into the overview of a new user", async () => {
    await callApi(testApp, USER_A, "POST", "/budget/categories", { name: "Combustível" });

    const overview = (await (
      await callApi(testApp, USER_B, "GET", "/budget/overview?competence_month=2026-12-01")
    ).json()) as OverviewBody;

    expect(overview.category_names).toEqual(SEEDED);
  });
});
