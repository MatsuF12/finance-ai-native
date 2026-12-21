"use client";

import { CategoryOptions } from "@/domains/finance/components/category-options";
import { SourceOptions } from "@/domains/finance/components/source-options";
import { useCommitments } from "@/domains/finance/hooks/use-commitments";
import { useTransactionForm } from "@/domains/finance/hooks/use-transaction-form";
import type { AccountItem, CardItem } from "@/domains/finance/types/finance-api.types";
import { formatBrl, formatDayMonth } from "@/domains/finance/utils/format.util";
import { competenceOptionsOf, type TransactionDraft } from "@/domains/finance/utils/transaction-draft.util";
import { Button } from "@/shared/ui/button";
import { SegmentedControl, type SegmentOption } from "@/shared/ui/segmented-control";
import { SelectField } from "@/shared/ui/select-field";
import { TextField } from "@/shared/ui/text-field";
import { formatMonth } from "@/shared/utils/format.util";

interface TransactionFormProps {
  accounts: AccountItem[];
  cards: CardItem[];
  token: string | null;
  today: string;
  onCreated: () => void;
}

const DIRECTION_OPTIONS: SegmentOption<TransactionDraft["direction"]>[] = [
  { value: "expense", label: "Despesa" },
  { value: "income", label: "Receita" },
  { value: "correction", label: "Correção" },
];

export function TransactionForm({ accounts, cards, token, today, onCreated }: TransactionFormProps) {
  const form = useTransactionForm(cards, token, today, onCreated);
  const { draft, update } = form;
  const commitments = useCommitments(form.competenceMonth, "3m", token, true);
  const planned =
    commitments.state.status === "ready"
      ? commitments.state.data.items.filter((item) => item.status === "planned")
      : [];

  return (
    <form onSubmit={form.submit} aria-label="Novo lançamento" className="flex flex-col gap-4">
      <SegmentedControl
        label="Tipo do lançamento"
        options={DIRECTION_OPTIONS}
        value={draft.direction}
        onChange={(value) => update("direction", value)}
      />
      <TextField
        label="Descrição"
        required
        value={draft.description}
        onChange={(event) => update("description", event.target.value)}
      />
      <TextField
        label="Estabelecimento (opcional)"
        value={draft.merchant}
        onChange={(event) => update("merchant", event.target.value)}
      />
      <TextField
        label="Valor (R$)"
        inputMode="decimal"
        placeholder="0,00"
        required
        value={draft.amount}
        onChange={(event) => update("amount", event.target.value)}
      />
      {draft.direction === "correction" ? (
        <p className="text-sm text-muted">
          Correção soma ao saldo com o sinal informado, por exemplo -42,50 para tirar. Lançamentos anteriores não mudam.
        </p>
      ) : null}
      <TextField
        label="Data da compra"
        type="date"
        required
        value={draft.purchaseDate}
        onChange={(event) => update("purchaseDate", event.target.value)}
      />
      <SelectField
        label="Mês de competência"
        value={form.competenceMonth}
        onChange={(event) => update("competenceMonth", event.target.value)}
      >
        {competenceOptionsOf(today).map((month) => (
          <option key={month} value={month}>
            {formatMonth(new Date(`${month}T00:00:00`))}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="Conta ou cartão"
        required
        value={draft.source}
        onChange={(event) => update("source", event.target.value)}
      >
        <option value="" disabled>
          Escolha a conta ou o cartão
        </option>
        <SourceOptions accounts={accounts} cards={cards} />
      </SelectField>
      {form.cycle === null ? null : (
        <p className="text-sm text-muted">
          Fatura de {formatDayMonth(form.cycle.start)} a {formatDayMonth(form.cycle.end)}
        </p>
      )}
      <SelectField
        label="Compromisso previsto (opcional)"
        value={draft.installmentId}
        onChange={(event) => update("installmentId", event.target.value)}
      >
        <option value="">Nenhum, é uma despesa nova</option>
        {planned.map((item) => (
          <option key={item.id} value={item.id}>
            {formatDayMonth(item.planned_date)} · {item.description} · {item.number}/{item.count} ·{" "}
            {formatBrl(item.amount)}
          </option>
        ))}
      </SelectField>
      {draft.installmentId === "" ? null : (
        <p className="text-sm text-muted">
          Este lançamento quita o compromisso escolhido, que deixa de contar em dobro.
        </p>
      )}
      <SelectField
        label="Categoria"
        value={draft.category}
        onChange={(event) => update("category", event.target.value as TransactionDraft["category"])}
      >
        <option value="">Sem categoria</option>
        <CategoryOptions />
      </SelectField>
      <Button type="submit" disabled={form.pending} className="self-start">
        Lançar
      </Button>
      {form.message === null ? null : (
        <p role="status" className="text-sm text-danger">
          {form.message}
        </p>
      )}
    </form>
  );
}
