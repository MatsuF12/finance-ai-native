"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { updateCard } from "@/domains/finance/hooks/use-card-writes";
import type { CardItem } from "@/domains/finance/types/finance-api.types";
import { RemoteView } from "@/domains/finance/components/remote-view";
import { Button } from "@/shared/ui/button";
import { Chip } from "@/shared/ui/chip";
import { SelectField } from "@/shared/ui/select-field";
import type { RemoteState } from "@/shared/types";

interface LinkedCardsPanelProps {
  accountId: string;
  cards: RemoteState<CardItem[]>;
  token: string | null;
  onChanged: () => void;
}

export function LinkedCardsPanel({ accountId, cards, token, onChanged }: LinkedCardsPanelProps) {
  return (
    <section aria-labelledby="linked-cards-title" className="flex flex-col gap-3">
      <h2 id="linked-cards-title" className="text-base font-semibold">
        Cartões vinculados
      </h2>
      <RemoteView state={cards} skeletonClassName="h-16">
        {(items) => <LinkedCardsBody accountId={accountId} cards={items} token={token} onChanged={onChanged} />}
      </RemoteView>
    </section>
  );
}

function LinkedCardsBody({
  accountId,
  cards,
  token,
  onChanged,
}: {
  accountId: string;
  cards: CardItem[];
  token: string | null;
  onChanged: () => void;
}) {
  const linked = cards.filter((card) => card.account_id === accountId);
  const others = cards.filter((card) => card.account_id !== accountId);
  return (
    <div className="flex flex-col gap-4">
      {linked.length === 0 ? (
        <p className="text-sm text-muted">Nenhum cartão vinculado.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {linked.map((card) => (
            <li
              key={card.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-surface-raised p-3 shadow-soft"
            >
              <Link href={`/cards/${card.id}`} className="font-medium underline-offset-4 hover:underline">
                {card.name}
              </Link>
              <span className="flex items-center gap-2">
                <Chip label="Vinculado" tone="success" />
                <UnlinkButton cardId={card.id} token={token} onChanged={onChanged} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {others.length === 0 ? null : (
        <LinkForm accountId={accountId} cards={others} token={token} onChanged={onChanged} />
      )}
    </div>
  );
}

function UnlinkButton({ cardId, token, onChanged }: { cardId: string; token: string | null; onChanged: () => void }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <span className="flex items-center gap-2">
      <Button
        variant="secondary"
        className="px-3 py-1.5"
        onClick={async () => {
          const result = await updateCard(cardId, { account_id: null }, token);
          if (result.ok) onChanged();
          else setMessage(result.message);
        }}
      >
        Desvincular
      </Button>
      {message === null ? null : (
        <span role="alert" className="text-sm text-danger">
          {message}
        </span>
      )}
    </span>
  );
}

function LinkForm({
  accountId,
  cards,
  token,
  onChanged,
}: {
  accountId: string;
  cards: CardItem[];
  token: string | null;
  onChanged: () => void;
}) {
  const baseId = useId();
  const [cardId, setCardId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cardId === "") {
      setMessage("Escolha um cartão para vincular.");
      return;
    }
    setPending(true);
    const result = await updateCard(cardId, { account_id: accountId }, token);
    setPending(false);
    setMessage(result.ok ? "Cartão vinculado." : result.message);
    if (result.ok) {
      setCardId("");
      onChanged();
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label="Vincular cartão"
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
    >
      <SelectField
        id={`${baseId}-card`}
        label="Cartão para vincular"
        value={cardId}
        onChange={(event) => setCardId(event.target.value)}
      >
        <option value="">Escolha um cartão</option>
        {cards.map((card) => (
          <option key={card.id} value={card.id}>
            {card.name}
            {card.account_id === null ? " (sem conta)" : " (vinculado a outra conta)"}
          </option>
        ))}
      </SelectField>
      <Button type="submit" variant="secondary" disabled={pending}>
        Vincular cartão
      </Button>
      <p role="status" aria-live="polite" className="text-sm text-muted">
        {message}
      </p>
    </form>
  );
}
