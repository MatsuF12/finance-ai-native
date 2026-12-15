"use client";

import { useState, type FormEvent } from "react";
import { useStatementPayment } from "@/domains/finance/hooks/use-statement-payment";
import type { AccountItem, CardItem } from "@/domains/finance/types/finance-api.types";

interface StatementPaymentFormProps {
  card: CardItem;
  accounts: AccountItem[];
  token: string | null;
}

// No statements endpoint exists yet, so the cycle start is typed by the user.
export function StatementPaymentForm({ card, accounts, token }: StatementPaymentFormProps) {
  const [periodStart, setPeriodStart] = useState("");
  const [paidAt, setPaidAt] = useState("");
  const [accountId, setAccountId] = useState("");
  const payment = useStatementPayment(token);
  const defaultAccountLabel = card.account_id === null ? "Sem conta vinculada" : "Conta do cartão";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await payment.pay({ cardId: card.id, periodStart, paidAt, accountId: accountId === "" ? null : accountId });
  }

  return (
    <form onSubmit={handleSubmit} aria-label={`Pagar fatura de ${card.name}`}>
      <label>
        Início do ciclo da fatura
        <input type="date" required value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} />
      </label>
      <label>
        Data do pagamento
        <input type="date" required value={paidAt} onChange={(event) => setPaidAt(event.target.value)} />
      </label>
      <label>
        Conta que paga
        <select value={accountId} onChange={(event) => setAccountId(event.target.value)}>
          <option value="">{defaultAccountLabel}</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" disabled={payment.pending}>
        Registrar pagamento da fatura
      </button>
      {payment.message === null ? null : <p role="status">{payment.message}</p>}
    </form>
  );
}
