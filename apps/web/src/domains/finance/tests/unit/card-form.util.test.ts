import { describe, expect, it } from "vitest";
import { cardFormToBody, EMPTY_CARD_FORM, type CardFormValues } from "@/domains/finance/utils/card-form.util";

const valid: CardFormValues = {
  ...EMPTY_CARD_FORM,
  name: "Nubank Ultravioleta",
  closingDay: "3",
  dueDay: "10",
};

describe("cardFormToBody", () => {
  it("builds the create body with blank optional fields as null", () => {
    const outcome = cardFormToBody(valid);

    expect(outcome).toEqual({
      ok: true,
      body: {
        name: "Nubank Ultravioleta",
        issuer: null,
        brand: null,
        closing_day: 3,
        due_day: 10,
        payment_day: null,
        actual_limit: null,
        configured_limit: null,
        account_id: null,
      },
    });
  });

  it("FS-40: accepts a 50-character name and refuses a 51-character one", () => {
    expect(cardFormToBody({ ...valid, name: "a".repeat(50) }).ok).toBe(true);

    const refused = cardFormToBody({ ...valid, name: "a".repeat(51) });

    expect(refused).toMatchObject({ ok: false, errors: { name: "Use até 50 caracteres." } });
  });

  it("refuses a day outside 1 to 31, and a required day left blank", () => {
    expect(cardFormToBody({ ...valid, closingDay: "32" })).toMatchObject({
      ok: false,
      errors: { closingDay: expect.any(String) },
    });
    expect(cardFormToBody({ ...valid, dueDay: "" })).toMatchObject({
      ok: false,
      errors: { dueDay: expect.any(String) },
    });
  });

  it("reads the informative limits in pt-BR as decimal text", () => {
    const outcome = cardFormToBody({ ...valid, actualLimit: "5.000,00", configuredLimit: "1200" });

    expect(outcome).toMatchObject({ ok: true, body: { actual_limit: "5000.00", configured_limit: "1200.00" } });
  });

  it("refuses a limit that is not a positive amount", () => {
    expect(cardFormToBody({ ...valid, actualLimit: "abc" })).toMatchObject({
      ok: false,
      errors: { actualLimit: expect.any(String) },
    });
  });

  it("sends a blank account as null, which unlinks the card (ADR-036)", () => {
    const outcome = cardFormToBody({ ...valid, accountId: "" });

    expect(outcome).toMatchObject({ ok: true, body: { account_id: null } });
  });
});
