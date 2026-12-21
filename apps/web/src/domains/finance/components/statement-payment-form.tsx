"use client";

import { useId, useState, type FormEvent } from "react";
import { useStatementPayment } from "@/domains/finance/hooks/use-statement-payment";
import type { AccountItem, CardStatement } from "@/domains/finance/types/finance-api.types";
import { Button } from "@/shared/ui/button";
import { SelectField } from "@/shared/ui/select-field";
import { TextField } from "@/shared/ui/text-field";
import { formatMoney } from "@/shared/utils/format.util";
import { decimalToCents } from "@/domains/finance/utils/format.util";

interface StatementPaymentFormProps {
  cardId: string;
  cardLinkedAccountId: string | null;
  statement: CardStatement;
  accounts: AccountItem[];
  token: string | null;
  onPaid: () => void;
}

export function StatementPaymentForm({
  cardId,
  cardLinkedAccountId,
  statement,
  accounts,
  token,
  onPaid,
}: StatementPaymentFormProps) {
  const baseId = useId();
  const [paidAt, setPaidAt] = useState("");
  const [accountId, setAccountId] = useState("");
  const [invalid, setInvalid] = useState(false);
  const payment = useStatementPayment(token);
  const defaultAccountLabel = cardLinkedAccountId === null ? "Sem conta vinculada" : "Conta vinculada ao cartão";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (paidAt === "") {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    const outcome = await payment.pay({
      cardId,
      periodStart: statement.period_start,
      paidAt,
      accountId: accountId === "" ? null : accountId,
    });
    if (outcome.ok) onPaid();
  }

  const paidAtId = `${baseId}-paid-at`;
  const errorId = `${baseId}-paid-at-error`;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label={`Pagar fatura de ${statement.period_start}`}
      className="flex flex-col gap-4"
    >
      <p className="text-sm">
        Valor da fatura:{" "}
        <strong className="tabular-nums">{formatMoney(decimalToCents(statement.purchases_total))}</strong>
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <TextField
            id={paidAtId}
            type="date"
            label="Data do pagamento"
            value={paidAt}
            aria-invalid={invalid}
            aria-describedby={invalid ? errorId : undefined}
            onChange={(event) => setPaidAt(event.target.value)}
          />
          {invalid ? (
            <p id={errorId} className="text-sm text-danger">
              Informe a data do pagamento.
            </p>
          ) : null}
        </div>
        <SelectField
          id={`${baseId}-account`}
          label="Conta que paga"
          value={accountId}
          onChange={(event) => setAccountId(event.target.value)}
        >
          <option value="">{defaultAccountLabel}</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={payment.pending}>
          Registrar pagamento
        </Button>
        <p role="status" aria-live="polite" className="text-sm text-muted">
          {payment.message}
        </p>
      </div>
    </form>
  );
}
