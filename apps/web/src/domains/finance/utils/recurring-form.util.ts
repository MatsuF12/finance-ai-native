import { centsToDecimal, parseAmountInput } from "@/domains/finance/utils/amount-input.util";
import type { InstallmentPlanBody } from "@/domains/finance/types/finance-api.types";

export interface RecurringFormValues {
  description: string;
  monthlyAmount: string;
  months: string;
  firstPlannedDate: string;
}

export type RecurringFormField = keyof RecurringFormValues;
export type RecurringFormErrors = Partial<Record<RecurringFormField, string>>;
export type RecurringFormOutcome = { ok: true; body: InstallmentPlanBody } | { ok: false; errors: RecurringFormErrors };

export const RECURRING_MAX_MONTHS = 120;
export const RECURRING_DESCRIPTION_MAX_LENGTH = 100;

export const EMPTY_RECURRING_FORM: RecurringFormValues = {
  description: "",
  monthlyAmount: "",
  months: "",
  firstPlannedDate: "",
};

export function recurringFormToBody(values: RecurringFormValues, clientKey: string): RecurringFormOutcome {
  const errors: RecurringFormErrors = {};
  const description = values.description.trim();
  if (description === "") errors.description = "Informe o nome do custo, como Netflix.";
  else if (description.length > RECURRING_DESCRIPTION_MAX_LENGTH) {
    errors.description = `Use até ${RECURRING_DESCRIPTION_MAX_LENGTH} caracteres.`;
  }

  const monthlyCents = parseAmountInput(values.monthlyAmount);
  if (monthlyCents === null) errors.monthlyAmount = "Informe o valor mensal, como 39,90.";

  const months = Number(values.months.trim());
  if (!Number.isInteger(months) || months < 1 || months > RECURRING_MAX_MONTHS) {
    errors.months = `Informe de 1 a ${RECURRING_MAX_MONTHS} meses.`;
  }

  if (values.firstPlannedDate === "") errors.firstPlannedDate = "Informe a data do primeiro pagamento.";

  if (Object.keys(errors).length > 0 || monthlyCents === null) return { ok: false, errors };
  return {
    ok: true,
    body: {
      description,
      card_id: null,
      total_amount: `-${centsToDecimal(monthlyCents * months)}`,
      installment_count: months,
      first_planned_date: values.firstPlannedDate,
      kind: "recurring",
      client_key: clientKey,
    },
  };
}
