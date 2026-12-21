import { useState, type FormEvent } from "react";
import { createTransaction } from "@/domains/finance/hooks/use-create-transaction";
import type { CardItem } from "@/domains/finance/types/finance-api.types";
import {
  buildTransactionBody,
  competenceMonthOf,
  emptyDraftOf,
  sourceOf,
  type TransactionDraft,
} from "@/domains/finance/utils/transaction-draft.util";
import { statementCycleOf, type StatementCycle } from "@/domains/finance/utils/statement-cycle.util";

export function useTransactionForm(cards: CardItem[], token: string | null, today: string, onCreated: () => void) {
  const [draft, setDraft] = useState<TransactionDraft>(() => emptyDraftOf(today));
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const source = sourceOf(draft.source, cards);
  const cycle: StatementCycle | null =
    source?.kind === "card" ? statementCycleOf(draft.purchaseDate, source.card.closing_day) : null;

  function update<Field extends keyof TransactionDraft>(field: Field, value: TransactionDraft[Field]) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const check = buildTransactionBody(draft, cards);
    if (!check.ok) {
      setMessage(check.message);
      return;
    }
    setPending(true);
    const outcome = await createTransaction(check.body, token);
    setPending(false);
    if (!outcome.ok) {
      setMessage(outcome.message);
      return;
    }
    setDraft(emptyDraftOf(today));
    setMessage(null);
    onCreated();
  }

  return {
    draft,
    update,
    cycle,
    competenceMonth: competenceMonthOf(draft),
    message,
    pending,
    submit,
  };
}
