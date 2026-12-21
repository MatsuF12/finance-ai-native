"use client";

import Link from "next/link";
import { useState } from "react";
import { CardForm } from "@/domains/finance/components/card-form";
import { InformativeLimit } from "@/domains/finance/components/informative-limit";
import { InstallmentSection } from "@/domains/finance/components/installment-section";
import { StatementSection } from "@/domains/finance/components/statement-section";
import { useAccounts } from "@/domains/finance/hooks/use-accounts";
import { useCardDetail } from "@/domains/finance/hooks/use-card-detail";
import { updateCard } from "@/domains/finance/hooks/use-card-writes";
import { cardFormFromDetail } from "@/domains/finance/utils/card-form.util";
import { decimalToCents, formatDayMonth } from "@/domains/finance/utils/format.util";
import type {
  AccountItem,
  CardDetail,
  CardStatement,
  InstallmentGroup,
} from "@/domains/finance/types/finance-api.types";
import { RemoteView } from "@/domains/finance/components/remote-view";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Chip } from "@/shared/ui/chip";
import { DarkTile } from "@/shared/ui/dark-tile";
import { IconBadge } from "@/shared/ui/icon-badge";
import { PageHeader } from "@/shared/ui/page-header";
import { Sheet } from "@/shared/ui/sheet";
import { formatMoney } from "@/shared/utils/format.util";
import type { RemoteState } from "@/shared/types";

interface CardDetailScreenProps {
  cardId: string;
  token: string | null;
}

export function CardDetailScreen({ cardId, token }: CardDetailScreenProps) {
  const detail = useCardDetail(cardId, token);
  const { state: accounts } = useAccounts(token, "");
  const accountList = accounts.status === "ready" ? accounts.data : [];

  return (
    <section aria-labelledby="card-title" className="flex flex-col gap-6">
      <Link href="/cards" className="text-sm text-muted underline-offset-4 hover:underline">
        Voltar para cartões
      </Link>
      <RemoteView state={detail.card} skeletonClassName="h-32">
        {(card) => (
          <CardContent
            card={card}
            accounts={accountList}
            statements={detail.statements}
            installments={detail.installments}
            token={token}
            onChanged={detail.reload}
          />
        )}
      </RemoteView>
    </section>
  );
}

interface CardContentProps {
  card: CardDetail;
  accounts: AccountItem[];
  statements: RemoteState<CardStatement[]>;
  installments: RemoteState<InstallmentGroup[]>;
  token: string | null;
  onChanged: () => void;
}

function CardContent({ card, accounts, statements, installments, token, onChanged }: CardContentProps) {
  const [editing, setEditing] = useState(false);
  const linkedName = accounts.find((account) => account.id === card.account_id)?.name ?? "vinculada";
  return (
    <>
      <PageHeader
        titleId="card-title"
        title={card.name}
        eyebrow={card.issuer ?? undefined}
        actions={
          <>
            <Button variant="secondary" aria-haspopup="dialog" onClick={() => setEditing(true)}>
              Editar cartão
            </Button>
            <Link
              href="/imports"
              className="inline-flex items-center justify-center rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent shadow-soft"
            >
              Importar fatura
            </Link>
          </>
        }
      />
      <div className="flex flex-wrap gap-2">
        <Chip label={card.account_label ?? `Conta ${linkedName}`} />
      </div>
      <RemoteView state={statements} skeletonClassName="h-24">
        {(items) => <CycleSummary card={card} statements={items} />}
      </RemoteView>
      <RemoteView state={statements} skeletonClassName="h-48">
        {(items) => (
          <StatementSection card={card} statements={items} accounts={accounts} token={token} onPaid={onChanged} />
        )}
      </RemoteView>
      <RemoteView state={installments} skeletonClassName="h-24">
        {(groups) => <InstallmentSection cardId={card.id} groups={groups} token={token} onChanged={onChanged} />}
      </RemoteView>
      <Sheet open={editing} title="Editar cartão" onClose={() => setEditing(false)}>
        <CardForm
          initialValues={cardFormFromDetail(card, card.account_id)}
          accounts={accounts}
          submitLabel="Salvar cartão"
          onSubmit={(body) => updateCard(card.id, body, token)}
          onSaved={() => {
            onChanged();
            setEditing(false);
          }}
        />
      </Sheet>
    </>
  );
}

function CycleSummary({ card, statements }: { card: CardDetail; statements: CardStatement[] }) {
  const open = statements.find((statement) => statement.status === "open");
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card className="flex flex-col gap-1">
        <IconBadge name="list" />
        <span className="mt-2 text-sm text-muted">Fechamento do ciclo aberto</span>
        <p className="text-lg font-semibold tabular-nums">
          {open === undefined ? `Todo dia ${card.closing_day}` : formatDayMonth(open.closing_date)}
        </p>
      </Card>
      <Card className="flex flex-col gap-1">
        <IconBadge name="bank" />
        <span className="mt-2 text-sm text-muted">Vencimento da fatura aberta</span>
        <p className="text-lg font-semibold tabular-nums">
          {open === undefined ? `Todo dia ${card.due_day}` : formatDayMonth(open.due_date)}
        </p>
      </Card>
      <DarkTile className="flex flex-col gap-1">
        <span className="text-sm text-on-charcoal-muted">Saldo projetado do cartão</span>
        <p className="text-3xl font-semibold tabular-nums">{formatMoney(decimalToCents(card.projected_balance))}</p>
        <span className="text-xs text-on-charcoal-muted">Compras do ciclo menos o que já foi pago.</span>
        <div className="mt-2 text-sm text-on-charcoal">
          <InformativeLimit limit={card.limits.actual_limit ?? card.limits.configured_limit} />
        </div>
      </DarkTile>
    </div>
  );
}
