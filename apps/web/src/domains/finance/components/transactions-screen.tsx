"use client";

import { useState } from "react";
import { TransactionFilters } from "@/domains/finance/components/transaction-filters";
import { TransactionForm } from "@/domains/finance/components/transaction-form";
import { TransactionsSkeleton } from "@/domains/finance/components/page-skeletons";
import { TransactionList } from "@/domains/finance/components/transaction-list";
import { RemoteView } from "@/domains/finance/components/remote-view";
import { useAccounts } from "@/domains/finance/hooks/use-accounts";
import { useCards } from "@/domains/finance/hooks/use-cards";
import { useTransactions } from "@/domains/finance/hooks/use-transactions";
import { localIsoDate } from "@/domains/finance/utils/budget-period.util";
import { shiftCompetenceMonth } from "@/domains/finance/utils/month.util";
import { filterTransactions, NO_FILTER, type TransactionFilter } from "@/domains/finance/utils/transaction-list.util";
import { Button } from "@/shared/ui/button";
import { Sheet } from "@/shared/ui/sheet";
import { formatMonth } from "@/shared/utils/format.util";

interface TransactionsScreenProps {
  competenceMonth: string;
  openForm: boolean;
  token: string | null;
}

export function TransactionsScreen({ competenceMonth, openForm, token }: TransactionsScreenProps) {
  const [month, setMonth] = useState(competenceMonth);
  const [formOpen, setFormOpen] = useState(openForm);
  const [filter, setFilter] = useState<TransactionFilter>(NO_FILTER);
  const [today] = useState(() => localIsoDate(new Date()));
  const transactions = useTransactions(month, token);
  const { state: accountState } = useAccounts(token, "");
  const { state: cardState } = useCards(token);
  const accounts = accountState.status === "ready" ? accountState.data : [];
  const cards = cardState.status === "ready" ? cardState.data : [];

  return (
    <section aria-labelledby="transactions-title" className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 id="transactions-title" className="page-title">
            Lançamentos
          </h1>
          <p className="text-sm text-muted">{formatMonth(new Date(`${month}T00:00:00`))}</p>
        </div>
        <div role="group" aria-label="Mês e lançamento" className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" onClick={() => setMonth(shiftCompetenceMonth(month, -1))}>
            Mês anterior
          </Button>
          <Button type="button" variant="secondary" onClick={() => setMonth(shiftCompetenceMonth(month, 1))}>
            Próximo mês
          </Button>
          <Button type="button" onClick={() => setFormOpen(true)}>
            Lançar
          </Button>
        </div>
      </header>
      <TransactionFilters filter={filter} onChange={setFilter} accounts={accounts} cards={cards} />
      <RemoteView state={transactions.state} skeleton={<TransactionsSkeleton />}>
        {(body) => (
          <TransactionList
            transactions={filterTransactions(body.transactions, filter)}
            monthCount={body.transactions.length}
            spendTotal={body.total}
            accounts={accounts}
            cards={cards}
            onLaunch={() => setFormOpen(true)}
          />
        )}
      </RemoteView>
      <Sheet open={formOpen} title="Novo lançamento" onClose={() => setFormOpen(false)}>
        <TransactionForm
          accounts={accounts}
          cards={cards}
          token={token}
          today={today}
          onCreated={() => {
            setFormOpen(false);
            transactions.reload();
          }}
        />
      </Sheet>
    </section>
  );
}
