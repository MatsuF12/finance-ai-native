"use client";

import { useId, useState, type FormEvent } from "react";
import { updateAccount } from "@/domains/finance/hooks/use-account-writes";
import {
  realignFormToBody,
  type AccountFormErrors,
  type AccountFormValues,
} from "@/domains/finance/utils/account-form.util";
import { decimalToCents, formatDayMonth } from "@/domains/finance/utils/format.util";
import type { AccountDetail } from "@/domains/finance/types/finance-api.types";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { TextField } from "@/shared/ui/text-field";
import { formatMoney } from "@/shared/utils/format.util";

interface RealignBalanceFormProps {
  account: AccountDetail;
  token: string | null;
  onSaved: () => void;
}

export function RealignBalanceForm({ account, token, onSaved }: RealignBalanceFormProps) {
  const baseId = useId();
  const [values, setValues] = useState<AccountFormValues>({
    name: account.name,
    institution: account.institution ?? "",
    type: account.type,
    anchorBalance: "",
    anchorCutoffDate: "",
  });
  const [errors, setErrors] = useState<AccountFormErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const outcome = realignFormToBody(values);
    if (!outcome.ok) {
      setErrors(outcome.errors);
      setMessage("Revise os campos destacados.");
      return;
    }
    setErrors({});
    setPending(true);
    const result = await updateAccount(account.id, outcome.body, token);
    setPending(false);
    setMessage(result.ok ? "Saldo realinhado." : result.message);
    if (result.ok) onSaved();
  }

  const balanceId = `${baseId}-balance`;
  const cutoffId = `${baseId}-cutoff`;
  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Realinhar saldo" className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        O saldo real passa a partir da data de corte. Movimentos anteriores a ela deixam de somar ao saldo.
      </p>
      <div className="flex flex-col gap-1.5">
        <TextField
          id={balanceId}
          label="Novo saldo"
          inputMode="decimal"
          placeholder="4.000,00"
          value={values.anchorBalance}
          aria-invalid={errors.anchorBalance !== undefined}
          aria-describedby={errors.anchorBalance === undefined ? undefined : `${balanceId}-error`}
          onChange={(event) => setValues((current) => ({ ...current, anchorBalance: event.target.value }))}
        />
        <FieldError id={`${balanceId}-error`} message={errors.anchorBalance} />
      </div>
      <div className="flex flex-col gap-1.5">
        <TextField
          id={cutoffId}
          label="Data de corte"
          type="date"
          value={values.anchorCutoffDate}
          aria-invalid={errors.anchorCutoffDate !== undefined}
          aria-describedby={errors.anchorCutoffDate === undefined ? undefined : `${cutoffId}-error`}
          onChange={(event) => setValues((current) => ({ ...current, anchorCutoffDate: event.target.value }))}
        />
        <FieldError id={`${cutoffId}-error`} message={errors.anchorCutoffDate} />
      </div>
      <p className="text-xs text-muted">
        Âncora atual: {formatMoney(decimalToCents(account.anchor_balance))}
        {account.anchor_cutoff_date === null ? "" : ` em ${formatDayMonth(account.anchor_cutoff_date)}`}.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          Salvar saldo
        </Button>
        <p role="status" aria-live="polite" className="text-sm text-muted">
          {message}
        </p>
      </div>
    </form>
  );
}
