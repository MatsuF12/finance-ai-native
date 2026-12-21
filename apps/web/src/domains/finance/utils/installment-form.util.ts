import { parseAmountInput, centsToDecimal } from "@/domains/finance/utils/amount-input.util";
import type { InstallmentPlanBody } from "@/domains/finance/types/finance-api.types";

export interface InstallmentFormValues {
  description: string;
  totalAmount: string;
  installmentCount: string;
  firstPlannedDate: string;
}

export type InstallmentFormField = keyof InstallmentFormValues;
export type InstallmentFormErrors = Partial<Record<InstallmentFormField, string>>;
export type InstallmentFormOutcome =
  { ok: true; body: InstallmentPlanBody } | { ok: false; errors: InstallmentFormErrors };

export const INSTALLMENT_MAX_COUNT = 120;
export const INSTALLMENT_DESCRIPTION_MAX_LENGTH = 100;

export const EMPTY_INSTALLMENT_FORM: InstallmentFormValues = {
  description: "",
  totalAmount: "",
  installmentCount: "",
  firstPlannedDate: "",
};

export function installmentFormToBody(values: InstallmentFormValues, cardId: string): InstallmentFormOutcome {
  const errors: InstallmentFormErrors = {};
  const description = values.description.trim();
  if (description === "") errors.description = "Informe a descrição da compra.";
  else if (description.length > INSTALLMENT_DESCRIPTION_MAX_LENGTH) {
    errors.description = `Use até ${INSTALLMENT_DESCRIPTION_MAX_LENGTH} caracteres.`;
  }

  const cents = parseAmountInput(values.totalAmount);
  if (cents === null) errors.totalAmount = "Informe um valor positivo, como 300,00.";

  const count = Number(values.installmentCount.trim());
  if (!Number.isInteger(count) || count < 1 || count > INSTALLMENT_MAX_COUNT) {
    errors.installmentCount = `Informe de 1 a ${INSTALLMENT_MAX_COUNT} parcelas.`;
  }

  if (values.firstPlannedDate === "") errors.firstPlannedDate = "Informe a data da primeira parcela.";

  if (Object.keys(errors).length > 0 || cents === null) return { ok: false, errors };
  return {
    ok: true,
    body: {
      description,
      card_id: cardId,
      total_amount: `-${centsToDecimal(cents)}`,
      installment_count: count,
      first_planned_date: values.firstPlannedDate,
    },
  };
}
