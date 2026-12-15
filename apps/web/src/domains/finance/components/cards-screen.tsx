"use client";

import { InformativeLimit } from "@/domains/finance/components/informative-limit";
import { StatementPaymentForm } from "@/domains/finance/components/statement-payment-form";
import { useAccounts } from "@/domains/finance/hooks/use-accounts";
import { useCards } from "@/domains/finance/hooks/use-cards";
import type { AccountItem, CardItem } from "@/domains/finance/types/finance-api.types";
import type { RemoteState } from "@/shared/types";

interface CardsScreenProps {
  token: string | null;
}

export function CardsScreen({ token }: CardsScreenProps) {
  const cards = useCards(token);
  const { state: accounts } = useAccounts(token, "");

  return (
    <section aria-labelledby="cards-title">
      <h1 id="cards-title">Cartões</h1>
      <CardList state={cards} accounts={accounts.status === "ready" ? accounts.data : []} token={token} />
    </section>
  );
}

interface CardListProps {
  state: RemoteState<CardItem[]>;
  accounts: AccountItem[];
  token: string | null;
}

function CardList({ state, accounts, token }: CardListProps) {
  switch (state.status) {
    case "ready":
      return <CardRows cards={state.data} accounts={accounts} token={token} />;
    case "loading":
      return <p>Carregando cartões…</p>;
    case "unauthenticated":
      return <p>Entre para ver seus cartões.</p>;
    case "error":
      return <p role="alert">{state.message}</p>;
  }
}

function CardRows({ cards, accounts, token }: { cards: CardItem[]; accounts: AccountItem[]; token: string | null }) {
  if (cards.length === 0) return <p>Nenhum cartão cadastrado.</p>;
  return (
    <ul>
      {cards.map((card) => (
        <li key={card.id}>
          <h2>{card.name}</h2>
          <p>{card.account_label ?? `Conta: ${accountName(card.account_id, accounts)}`}</p>
          <InformativeLimit limit={card.limits.actual_limit ?? card.limits.configured_limit} />
          <StatementPaymentForm card={card} accounts={accounts} token={token} />
        </li>
      ))}
    </ul>
  );
}

function accountName(accountId: string | null, accounts: AccountItem[]): string {
  return accounts.find((account) => account.id === accountId)?.name ?? "vinculada";
}
