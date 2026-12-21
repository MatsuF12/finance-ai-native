import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { callApi, createTestApp, USER_A, type TestApp } from "@/app/tests/support/test-app.support";

describe("GET /banks", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("lists the fixed banks, Nubank included, ordered by name", async () => {
    const response = await callApi(testApp, USER_A, "GET", "/banks");

    expect(response.status).toBe(200);
    const banks = (await response.json()) as { id: string; name: string }[];
    expect(banks).toContainEqual({ id: "nubank", name: "Nubank" });
    const names = banks.map((bank) => bank.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "pt-BR")));
  });

  it("requires authentication", async () => {
    const response = await testApp.app.request("/banks");

    expect(response.status).toBe(401);
  });
});
