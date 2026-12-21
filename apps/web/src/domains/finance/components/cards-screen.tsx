"use client";

import Link from "next/link";
import { useState } from "react";
import { BankCardVisual } from "@/domains/finance/components/bank-card-visual";
import { CardForm } from "@/domains/finance/components/card-form";
import { CardsSkeleton } from "@/domains/finance/components/page-skeletons";
import { InformativeLimit } from "@/domains/finance/components/informative-limit";
import { RemoteView } from "@/domains/finance/components/remote-view";
import { useAccounts } from "@/domains/finance/hooks/use-accounts";
import { createCard } from "@/domains/finance/hooks/use-card-writes";
import { useCards } from "@/domains/finance/hooks/use-cards";
import { EMPTY_CARD_FORM } from "@/domains/finance/utils/card-form.util";
import type { AccountItem, CardItem } from "@/domains/finance/types/finance-api.types";
import { PageHeader } from "@/shared/ui/page-header";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Chip } from "@/shared/ui/chip";
import { EmptyState } from "@/shared/ui/empty-state";
import type { RemoteState } from "@/shared/types";

interface CardsScreenProps {
  token: string | null;
}

export function CardsScreen({ token }: CardsScreenProps) {
  const cards = useCards(token);
  const { state: accounts } = useAccounts(token, "");
  const [creating, setCreating] = useState(false);
  const accountList = accounts.status === "ready" ? accounts.data : [];

  return (
    <section aria-labelledby="cards-title" className="flex flex-col gap-6">
      <PageHeader
        titleId="cards-title"
        title="Cartões"
        description="Cada cartão tem o seu próprio fechamento e vencimento."
        actions={
          <Button
            variant="secondary"
            aria-expanded={creating}
            aria-controls="new-card-panel"
            onClick={() => setCreating((current) => !current)}
          >
            {creating ? "Fechar cadastro" : "Novo cartão"}
          </Button>
        }
      />
      {creating ? (
        <Card id="new-card-panel" className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Novo cartão</h2>
          <CardForm
            initialValues={EMPTY_CARD_FORM}
            accounts={accountList}
            submitLabel="Cadastrar cartão"
            onSubmit={(body) => createCard(body, token)}
            onSaved={() => {
              cards.reload();
              setCreating(false);
            }}
          />
        </Card>
      ) : null}
      <CardList state={cards.state} accounts={accountList} />
    </section>
  );
}

function CardList({ state, accounts }: { state: RemoteState<CardItem[]>; accounts: AccountItem[] }) {
  return (
    <RemoteView state={state} skeleton={<CardsSkeleton />}>
      {(cards) => <CardGrid cards={cards} accounts={accounts} />}
    </RemoteView>
  );
}

function CardGrid({ cards, accounts }: { cards: CardItem[]; accounts: AccountItem[] }) {
  if (cards.length === 0) {
    return (
      <EmptyState
        title="Nenhum cartão cadastrado"
        description="Cadastre um cartão para acompanhar as faturas e os parcelamentos dele."
      />
    );
  }
  return (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {cards.map((card) => (
        <li key={card.id}>
          <CardTile card={card} accounts={accounts} />
        </li>
      ))}
    </ul>
  );
}

function CardTile({ card, accounts }: { card: CardItem; accounts: AccountItem[] }) {
  const accountName = accounts.find((account) => account.id === card.account_id)?.name;
  const accountLabel = card.account_label ?? `Conta ${accountName ?? "vinculada"}`;
  return (
    <Link
      href={`/cards/${card.id}`}
      className="block rounded-card focus-visible:outline-2 focus-visible:outline-primary"
    >
      <Card className="flex h-full flex-col gap-4 transition-transform hover:-translate-y-0.5 motion-reduce:transform-none">
        <BankCardVisual name={card.name} issuer={card.issuer} />
        <Chip label={accountLabel} className="w-fit" />
        <dl className="grid grid-cols-2 gap-2 text-sm tabular-nums">
          <dt className="text-muted">Fechamento</dt>
          <dd className="text-right font-medium">Dia {card.closing_day}</dd>
          <dt className="text-muted">Vencimento</dt>
          <dd className="text-right font-medium">Dia {card.due_day}</dd>
        </dl>
        <InformativeLimit limit={card.limits.actual_limit ?? card.limits.configured_limit} />
      </Card>
    </Link>
  );
}
