import { parseAmountInput, centsToDecimal } from "@/domains/finance/utils/amount-input.util";
import type { CardBody, CardDetail } from "@/domains/finance/types/finance-api.types";

export interface CardFormValues {
  name: string;
  issuer: string;
  brand: string;
  closingDay: string;
  dueDay: string;
  paymentDay: string;
  accountId: string;
  actualLimit: string;
  configuredLimit: string;
}

export type CardFormField = keyof CardFormValues;
export type CardFormErrors = Partial<Record<CardFormField, string>>;

export type CardFormOutcome = { ok: true; body: CardBody } | { ok: false; errors: CardFormErrors };

export const CARD_NAME_MAX_LENGTH = 50;

export const EMPTY_CARD_FORM: CardFormValues = {
  name: "",
  issuer: "",
  brand: "",
  closingDay: "",
  dueDay: "",
  paymentDay: "",
  accountId: "",
  actualLimit: "",
  configuredLimit: "",
};

export function cardFormToBody(values: CardFormValues): CardFormOutcome {
  const errors: CardFormErrors = {};
  const name = values.name.trim();
  if (name === "") errors.name = "Informe o nome do cartão.";
  else if (name.length > CARD_NAME_MAX_LENGTH) errors.name = `Use até ${CARD_NAME_MAX_LENGTH} caracteres.`;

  const closingDay = requiredDay(values.closingDay);
  if (closingDay === undefined) errors.closingDay = DAY_MESSAGE;
  const dueDay = requiredDay(values.dueDay);
  if (dueDay === undefined) errors.dueDay = DAY_MESSAGE;
  const paymentDay = optionalDay(values.paymentDay);
  if (paymentDay === undefined) errors.paymentDay = DAY_MESSAGE;
  const actualLimit = optionalLimit(values.actualLimit);
  if (actualLimit === undefined) errors.actualLimit = LIMIT_MESSAGE;
  const configuredLimit = optionalLimit(values.configuredLimit);
  if (configuredLimit === undefined) errors.configuredLimit = LIMIT_MESSAGE;

  const hasErrors = Object.keys(errors).length > 0;
  if (hasErrors || closingDay === undefined || dueDay === undefined) return { ok: false, errors };
  if (paymentDay === undefined || actualLimit === undefined || configuredLimit === undefined) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    body: {
      name,
      issuer: textOrNull(values.issuer),
      brand: textOrNull(values.brand),
      closing_day: closingDay,
      due_day: dueDay,
      payment_day: paymentDay,
      actual_limit: actualLimit,
      configured_limit: configuredLimit,
      account_id: values.accountId === "" ? null : values.accountId,
    },
  };
}

export function cardFormFromDetail(card: CardDetail, accountId: string | null): CardFormValues {
  return {
    name: card.name,
    issuer: card.issuer ?? "",
    brand: card.brand ?? "",
    closingDay: String(card.closing_day),
    dueDay: String(card.due_day),
    paymentDay: card.payment_day === null ? "" : String(card.payment_day),
    accountId: accountId ?? "",
    actualLimit: card.limits.actual_limit ?? "",
    configuredLimit: card.limits.configured_limit ?? "",
  };
}

function requiredDay(text: string): number | undefined {
  const day = optionalDay(text);
  return day === null ? undefined : day;
}

function optionalDay(text: string): number | null | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  if (!/^\d{1,2}$/.test(trimmed)) return undefined;
  const day = Number(trimmed);
  return day >= 1 && day <= 31 ? day : undefined;
}

function optionalLimit(text: string): string | null | undefined {
  if (text.trim() === "") return null;
  const cents = parseAmountInput(text);
  return cents === null ? undefined : centsToDecimal(cents);
}

function textOrNull(text: string): string | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : trimmed;
}

const DAY_MESSAGE = "Use um dia de 1 a 31.";
const LIMIT_MESSAGE = "Use um valor positivo, ou deixe em branco.";
