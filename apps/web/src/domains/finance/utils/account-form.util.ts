import type { AccountDetail, NewAccountBody, AccountBody } from "@/domains/finance/types/finance-api.types";

export type AccountType = AccountDetail["type"];

export const ACCOUNT_TYPE_OPTIONS: { value: AccountType; label: string }[] = [
  { value: "checking_account", label: "Conta corrente" },
  { value: "savings_account", label: "Poupança" },
  { value: "digital_wallet", label: "Carteira" },
  { value: "salary_account", label: "Conta salário" },
];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  checking_account: "Conta corrente",
  savings_account: "Poupança",
  digital_wallet: "Carteira",
  salary_account: "Conta salário",
};

export interface AccountFormValues {
  name: string;
  institution: string;
  type: AccountType;
  anchorBalance: string;
  anchorCutoffDate: string;
}

export type AccountFormField = keyof AccountFormValues;
export type AccountFormErrors = Partial<Record<AccountFormField, string>>;
export type AccountFormOutcome<T> = { ok: true; body: T } | { ok: false; errors: AccountFormErrors };

export const EMPTY_ACCOUNT_FORM: AccountFormValues = {
  name: "",
  institution: "",
  type: "checking_account",
  anchorBalance: "",
  anchorCutoffDate: "",
};

export function accountFormToCreateBody(values: AccountFormValues): AccountFormOutcome<NewAccountBody> {
  const name = values.name.trim();
  const errors: AccountFormErrors = {};
  if (name === "") errors.name = "Informe o nome da conta.";

  const anchor = readAnchor(values);
  if (anchor === "invalid-balance") errors.anchorBalance = BALANCE_MESSAGE;
  else if (anchor === "missing-cutoff") errors.anchorCutoffDate = CUTOFF_MESSAGE;
  if (Object.keys(errors).length > 0 || anchor === "invalid-balance" || anchor === "missing-cutoff") {
    return { ok: false, errors };
  }
  return {
    ok: true,
    body: {
      name,
      institution: textOrNull(values.institution),
      type: values.type,
      anchor_balance: anchor === null ? null : anchor.balance,
      anchor_cutoff_date: anchor === null ? null : anchor.cutoffDate,
    },
  };
}

export function realignFormToBody(values: AccountFormValues): AccountFormOutcome<AccountBody> {
  const balance = parseBalanceDecimal(values.anchorBalance);
  const cutoffDate = values.anchorCutoffDate.trim();
  const errors: AccountFormErrors = {};
  if (balance === null) errors.anchorBalance = BALANCE_MESSAGE;
  if (cutoffDate === "") errors.anchorCutoffDate = CUTOFF_MESSAGE;
  if (balance === null || cutoffDate === "" || Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, body: { anchor_balance: balance, anchor_cutoff_date: cutoffDate } };
}

export function settingsFormToBody(values: AccountFormValues): AccountFormOutcome<AccountBody> {
  const name = values.name.trim();
  if (name === "") return { ok: false, errors: { name: "Informe o nome da conta." } };
  return {
    ok: true,
    body: { name, institution: textOrNull(values.institution), type: values.type },
  };
}

export function parseBalanceDecimal(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed.includes(".") && !trimmed.includes(",")) return null;
  const match = BALANCE_PATTERN.exec(trimmed.replace(/\./g, "").replace(",", "."));
  if (match === null) return null;
  const [, sign = "", digits = "0", fraction = ""] = match;
  return `${sign}${digits}.${fraction.padEnd(2, "0")}`;
}

type AnchorRead = { balance: string; cutoffDate: string | null } | "invalid-balance" | "missing-cutoff" | null;

function readAnchor(values: AccountFormValues): AnchorRead {
  const balanceText = values.anchorBalance.trim();
  const cutoffDate = textOrNull(values.anchorCutoffDate);
  if (balanceText === "" && cutoffDate === null) return null;
  const balance = parseBalanceDecimal(balanceText === "" ? "0" : balanceText);
  if (balance === null) return "invalid-balance";
  if (cutoffDate !== null) return { balance, cutoffDate };
  return balance === "0.00" ? { balance, cutoffDate: null } : "missing-cutoff";
}

function textOrNull(text: string): string | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : trimmed;
}

const BALANCE_PATTERN = /^(-?)(\d{1,12})(?:\.(\d{1,2}))?$/;
const BALANCE_MESSAGE = "Informe um valor, como 4.000,00 ou -150,00.";
const CUTOFF_MESSAGE = "Informe a data de corte do saldo.";
