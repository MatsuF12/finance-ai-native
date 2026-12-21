import { describe, expect, it } from "vitest";
import {
  EMPTY_INSTALLMENT_FORM,
  installmentFormToBody,
  type InstallmentFormValues,
} from "@/domains/finance/utils/installment-form.util";

const CARD_ID = "11111111-1111-4111-8111-111111111111";

const valid: InstallmentFormValues = {
  ...EMPTY_INSTALLMENT_FORM,
  description: "Geladeira",
  totalAmount: "300,00",
  installmentCount: "3",
  firstPlannedDate: "2026-12-10",
};

describe("installmentFormToBody", () => {
  it("FS-39: stores the total as an expense, so the API receives a negative decimal", () => {
    expect(installmentFormToBody(valid, CARD_ID)).toEqual({
      ok: true,
      body: {
        description: "Geladeira",
        card_id: CARD_ID,
        total_amount: "-300.00",
        installment_count: 3,
        first_planned_date: "2026-12-10",
      },
    });
  });

  it("refuses a count outside 1 to 120 and a fraction of a count", () => {
    expect(installmentFormToBody({ ...valid, installmentCount: "0" }, CARD_ID)).toMatchObject({
      ok: false,
      errors: { installmentCount: expect.any(String) },
    });
    expect(installmentFormToBody({ ...valid, installmentCount: "121" }, CARD_ID)).toMatchObject({ ok: false });
    expect(installmentFormToBody({ ...valid, installmentCount: "2,5" }, CARD_ID)).toMatchObject({ ok: false });
  });

  it("refuses a total that is not a positive amount", () => {
    expect(installmentFormToBody({ ...valid, totalAmount: "0" }, CARD_ID)).toMatchObject({
      ok: false,
      errors: { totalAmount: expect.any(String) },
    });
  });

  it("refuses a blank description and a missing first date", () => {
    expect(installmentFormToBody({ ...valid, description: " ", firstPlannedDate: "" }, CARD_ID)).toMatchObject({
      ok: false,
      errors: { description: expect.any(String), firstPlannedDate: expect.any(String) },
    });
  });
});
