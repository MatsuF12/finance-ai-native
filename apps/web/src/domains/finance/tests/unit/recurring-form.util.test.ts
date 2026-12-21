import { describe, expect, it } from "vitest";
import {
  EMPTY_RECURRING_FORM,
  recurringFormToBody,
  type RecurringFormValues,
} from "@/domains/finance/utils/recurring-form.util";

const KEY = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const valid: RecurringFormValues = {
  description: " Netflix ",
  monthlyAmount: "39,90",
  months: "6",
  firstPlannedDate: "2026-12-10",
};

describe("recurringFormToBody", () => {
  it("sends one recurring plan whose total is the monthly amount times the months, as an expense", () => {
    expect(recurringFormToBody(valid, KEY)).toEqual({
      ok: true,
      body: {
        description: "Netflix",
        card_id: null,
        total_amount: "-239.40",
        installment_count: 6,
        first_planned_date: "2026-12-10",
        kind: "recurring",
        client_key: KEY,
      },
    });
  });

  it("sends the same client key on every call of the same declaration, so a retry replays it", () => {
    const first = recurringFormToBody(valid, KEY);
    const retry = recurringFormToBody(valid, KEY);

    expect(retry).toEqual(first);
  });

  it("refuses a month count out of 1 to 120", () => {
    expect(recurringFormToBody({ ...valid, months: "0" }, KEY)).toMatchObject({
      ok: false,
      errors: { months: "Informe de 1 a 120 meses." },
    });
    expect(recurringFormToBody({ ...valid, months: "121" }, KEY)).toMatchObject({ ok: false });
    expect(recurringFormToBody({ ...valid, months: "2,5" }, KEY)).toMatchObject({ ok: false });
  });

  it("refuses a blank name, a zero amount and a missing first date, and reports each field", () => {
    const outcome = recurringFormToBody({ ...EMPTY_RECURRING_FORM, monthlyAmount: "0" }, KEY);

    expect(outcome).toEqual({
      ok: false,
      errors: {
        description: "Informe o nome do custo, como Netflix.",
        monthlyAmount: "Informe o valor mensal, como 39,90.",
        months: "Informe de 1 a 120 meses.",
        firstPlannedDate: "Informe a data do primeiro pagamento.",
      },
    });
  });
});
