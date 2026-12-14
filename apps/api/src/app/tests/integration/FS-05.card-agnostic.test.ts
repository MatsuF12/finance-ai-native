import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  callApi,
  cardPayload,
  createTestApp,
  USER_A,
  USER_B,
  type TestApp,
} from "@/app/tests/support/test-app.support";

describe("FS-05: card-agnostic credit card model", () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.db.close();
  });

  it("saves a card with a free-form name and no issuer", async () => {
    const response = await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ name: "Cartão de viagem" }));

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ name: "Cartão de viagem", issuer: null });
  });

  it("FS-05 negative test: no issuer is hardcoded, any issuer name is saved as display data", async () => {
    for (const issuer of ["Nubank", "Mercado Pago", "Itaú", "Banco Sem Nome"]) {
      const response = await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ name: issuer, issuer }));

      expect(response.status).toBe(201);
      expect(await response.json()).toMatchObject({ issuer });
    }
  });

  it("keeps two users' cards with the same name independent", async () => {
    await callApi(testApp, USER_A, "POST", "/cards", cardPayload({ name: "Visa" }));
    await callApi(testApp, USER_B, "POST", "/cards", cardPayload({ name: "Visa" }));

    const cardsA = (await (await callApi(testApp, USER_A, "GET", "/cards")).json()) as { id: string }[];
    const cardsB = (await (await callApi(testApp, USER_B, "GET", "/cards")).json()) as { id: string }[];

    expect(cardsA).toHaveLength(1);
    expect(cardsB).toHaveLength(1);
    expect(cardsA[0]?.id).not.toBe(cardsB[0]?.id);
  });
});
