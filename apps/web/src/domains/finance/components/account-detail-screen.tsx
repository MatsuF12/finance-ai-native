"use client";

import Link from "next/link";
import { useState } from "react";
import { AccountSettingsForm } from "@/domains/finance/components/account-settings-form";
import { LinkedCardsPanel } from "@/domains/finance/components/linked-cards-panel";
import { ProjectionComposition } from "@/domains/finance/components/projection-composition";
import { RealignBalanceForm } from "@/domains/finance/components/realign-balance-form";
import { RemoteView } from "@/domains/finance/components/remote-view";
import { useAccountDetail } from "@/domains/finance/hooks/use-account-detail";
import { useCards } from "@/domains/finance/hooks/use-cards";
import { ACCOUNT_TYPE_LABELS } from "@/domains/finance/utils/account-form.util";
import { decimalToCents, formatDayMonth } from "@/domains/finance/utils/format.util";
import { classificationLabelOf, transferLabelOf } from "@/domains/finance/utils/movement-label.util";
import type { AccountDetail, AccountMovementsBody } from "@/domains/finance/types/finance-api.types";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Chip } from "@/shared/ui/chip";
import { DarkTile } from "@/shared/ui/dark-tile";
import { EmptyState } from "@/shared/ui/empty-state";
import { PageHeader } from "@/shared/ui/page-header";
import { Sheet } from "@/shared/ui/sheet";
import { formatDate, formatMoney, formatMonth } from "@/shared/utils/format.util";

interface AccountDetailScreenProps {
  accountId: string;
  competenceMonth: string;
  token: string | null;
}

export function AccountDetailScreen({ accountId, competenceMonth, token }: AccountDetailScreenProps) {
  const detail = useAccountDetail(accountId, competenceMonth, token);
  const cards = useCards(token);
  const [editing, setEditing] = useState(false);
  const [realigning, setRealigning] = useState(false);

  function changed() {
    detail.reload();
    cards.reload();
  }

  return (
    <section aria-labelledby="account-title" className="flex flex-col gap-6">
      <Link href="/accounts" className="text-sm text-muted underline-offset-4 hover:underline">
        Voltar para contas
      </Link>
      <RemoteView state={detail.account} skeletonClassName="h-32">
        {(account) => (
          <>
            <PageHeader
              titleId="account-title"
              title={account.name}
              eyebrow={account.institution ?? "Sem instituição"}
              actions={
                <>
                  <Button variant="secondary" aria-haspopup="dialog" onClick={() => setRealigning(true)}>
                    Realinhar saldo
                  </Button>
                  <Button variant="secondary" aria-haspopup="dialog" onClick={() => setEditing(true)}>
                    Editar conta
                  </Button>
                  <Link
                    href="/transactions?novo=1"
                    className="inline-flex items-center justify-center rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent shadow-soft"
                  >
                    Novo lançamento
                  </Link>
                </>
              }
            />
            <div className="flex flex-wrap gap-2">
              <Chip label={ACCOUNT_TYPE_LABELS[account.type]} />
            </div>
            <BalancePair account={account} />
            <ProjectionComposition state={detail.projection} />
            <LinkedCardsPanel accountId={account.id} cards={cards.state} token={token} onChanged={changed} />
            <RemoteView state={detail.movements} skeletonClassName="h-48">
              {(body) => <MovementList body={body} competenceMonth={competenceMonth} />}
            </RemoteView>
            <Sheet open={realigning} title="Realinhar saldo" onClose={() => setRealigning(false)}>
              <RealignBalanceForm
                account={account}
                token={token}
                onSaved={() => {
                  changed();
                  setRealigning(false);
                }}
              />
            </Sheet>
            <Sheet open={editing} title="Editar conta" onClose={() => setEditing(false)}>
              <AccountSettingsForm
                account={account}
                token={token}
                onSaved={() => {
                  changed();
                  setEditing(false);
                }}
              />
            </Sheet>
          </>
        )}
      </RemoteView>
    </section>
  );
}

function BalancePair({ account }: { account: AccountDetail }) {
  const realCents = decimalToCents(account.actual_balance);
  const projectedCents = decimalToCents(account.projected_balance);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="flex flex-col gap-2">
        <span className="text-sm text-muted">Saldo real</span>
        <p className="text-3xl font-semibold tabular-nums">{formatMoney(realCents)}</p>
        <p className="text-xs text-muted">{anchorCaptionOf(account)}</p>
      </Card>
      <DarkTile className="flex flex-col gap-2">
        <span className="text-sm text-on-charcoal-muted">Saldo projetado</span>
        <p className="text-3xl font-semibold tabular-nums">{formatMoney(projectedCents)}</p>
        <p className="text-xs text-on-charcoal-muted">{projectedCaption(account.projected_balance_at)}</p>
      </DarkTile>
    </div>
  );
}

function MovementList({ body, competenceMonth }: { body: AccountMovementsBody; competenceMonth: string }) {
  const movements = body.movements;
  const month = formatMonth(new Date(`${competenceMonth}T00:00:00`));
  return (
    <section aria-labelledby="movements-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="movements-title" className="text-base font-semibold">
          Movimentos de {month}
        </h2>
        <Link href="/transfers" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
          Ver transferências
        </Link>
      </div>
      {movements.length === 0 ? (
        <EmptyState title="Nenhum movimento ainda" description="Adicione um lançamento ou importe um PDF." />
      ) : (
        <ul className="flex flex-col divide-y divide-black/5 rounded-card bg-surface-raised shadow-soft">
          {movements.map((movement) => (
            <li key={movement.id} className="flex items-center justify-between gap-3 p-4 text-sm">
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{movement.description}</span>
                <span className="text-xs text-muted">{formatDayMonth(movement.purchase_date)}</span>
                {transferLabelOf(movement) === null ? null : (
                  <span className="text-xs text-muted">
                    {transferLabelOf(movement)} · {classificationLabelOf(movement)}
                  </span>
                )}
              </span>
              <span className="shrink-0 tabular-nums">{formatMoney(decimalToCents(movement.amount))}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function anchorCaptionOf(account: AccountDetail): string {
  if (account.anchor_cutoff_date === null) return "Sem saldo inicial informado.";
  const anchor = formatMoney(decimalToCents(account.anchor_balance));
  return `Âncora de ${anchor} em ${formatDayMonth(account.anchor_cutoff_date)} + movimentos desde então`;
}

function projectedCaption(at: string | null): string {
  if (at === null) return "Ainda não recalculado.";
  const date = new Date(at);
  const time = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `Atualizado em ${formatDate(date)} às ${time}`;
}
