"use client";

import { useId, useState, type FormEvent } from "react";
import { createTransaction } from "@/domains/finance/hooks/use-create-transaction";
import type { AccountItem, CommitmentItem } from "@/domains/finance/types/finance-api.types";
import { launchBodyOf, plannedAmountText, type LaunchValues } from "@/domains/finance/utils/launch-commitment.util";
import { formatDayMonth } from "@/domains/finance/utils/format.util";
import { parseAmountInput } from "@/domains/finance/utils/amount-input.util";
import { Button } from "@/shared/ui/button";
import { SelectField } from "@/shared/ui/select-field";
import { TextField } from "@/shared/ui/text-field";
import { formatMoney } from "@/shared/utils/format.util";

interface LaunchCommitmentFormProps {
  commitment: CommitmentItem;
  accounts: AccountItem[];
  token: string | null;
  today: string;
  onSettled: () => void;
  onCancel: () => void;
}

export function LaunchCommitmentForm({
  commitment,
  accounts,
  token,
  today,
  onSettled,
  onCancel,
}: LaunchCommitmentFormProps) {
  const baseId = useId();
  const [values, setValues] = useState<LaunchValues>({
    accountId: "",
    amount: plannedAmountText(commitment.amount),
    purchaseDate: today,
  });
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function update<Field extends keyof LaunchValues>(field: Field, value: LaunchValues[Field]) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const outcome = launchBodyOf(commitment, values);
    if (!outcome.ok) {
      setMessage(outcome.message);
      return;
    }
    setMessage(null);
    setConfirming(true);
  }

  async function confirm() {
    const outcome = launchBodyOf(commitment, values);
    if (!outcome.ok) {
      setConfirming(false);
      setMessage(outcome.message);
      return;
    }
    setPending(true);
    const result = await createTransaction(outcome.body, token);
    setPending(false);
    if (result.ok || result.status === 409) {
      onSettled();
      return;
    }
    setConfirming(false);
    setMessage(result.message);
  }

  const accountName = accounts.find((account) => account.id === values.accountId)?.name ?? "";
  const amountLabel = formatMoney(parseAmountInput(values.amount) ?? 0);

  if (confirming) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm">
          Lançar <span className="font-semibold">{commitment.description}</span> por{" "}
          <span className="font-semibold tabular-nums">{amountLabel}</span> em {accountName}, no dia{" "}
          {formatDayMonth(values.purchaseDate)}? Depois disso o compromisso sai da lista de pendentes.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" disabled={pending} onClick={confirm}>
            Confirmar lançamento
          </Button>
          <Button type="button" variant="secondary" disabled={pending} onClick={() => setConfirming(false)}>
            Voltar
          </Button>
        </div>
        <p role="status" aria-live="polite" className="text-sm text-danger">
          {message}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={review} noValidate aria-label={`Lançar ${commitment.description}`} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField
          id={`${baseId}-account`}
          label="Conta que pagou"
          value={values.accountId}
          onChange={(event) => update("accountId", event.target.value)}
        >
          <option value="">Escolha a conta</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </SelectField>
        <TextField
          id={`${baseId}-amount`}
          label="Valor pago (R$)"
          inputMode="decimal"
          value={values.amount}
          onChange={(event) => update("amount", event.target.value)}
        />
        <TextField
          id={`${baseId}-date`}
          label="Data do pagamento"
          type="date"
          value={values.purchaseDate}
          onChange={(event) => update("purchaseDate", event.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit">Revisar lançamento</Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <p role="status" aria-live="polite" className="text-sm text-danger">
          {message}
        </p>
      </div>
    </form>
  );
}
