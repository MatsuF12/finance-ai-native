"use client";

import { useState } from "react";
import { StatementPaymentForm } from "@/domains/finance/components/statement-payment-form";
import { StatementDetail } from "@/domains/finance/components/statement-detail";
import { useStatementDetail } from "@/domains/finance/hooks/use-statement-detail";
import type { AccountItem, CardDetail, CardStatement } from "@/domains/finance/types/finance-api.types";
import {
  cycleRangeLabel,
  statementStatusLabel,
  statementTypeLabel,
} from "@/domains/finance/utils/statement-label.util";
import { decimalToCents, formatDayMonth } from "@/domains/finance/utils/format.util";
import { Card } from "@/shared/ui/card";
import { Chip } from "@/shared/ui/chip";
import { EmptyState } from "@/shared/ui/empty-state";
import { formatMoney } from "@/shared/utils/format.util";

interface StatementSectionProps {
  card: CardDetail;
  statements: CardStatement[];
  accounts: AccountItem[];
  token: string | null;
  onPaid: () => void;
}

export function StatementSection({ card, statements, accounts, token, onPaid }: StatementSectionProps) {
  return (
    <section aria-labelledby="statements-title" className="flex flex-col gap-3">
      <h2 id="statements-title" className="text-base font-semibold">
        Faturas
      </h2>
      {statements.length === 0 ? (
        <EmptyState
          title="Nenhuma fatura ainda"
          description="Importe o PDF da fatura ou cadastre compras neste cartão."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {statements.map((statement) => (
            <li key={statement.period_start}>
              <StatementRow card={card} statement={statement} accounts={accounts} token={token} onPaid={onPaid} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface StatementRowProps extends Omit<StatementSectionProps, "statements"> {
  statement: CardStatement;
}

function StatementRow({ card, statement, accounts, token, onPaid }: StatementRowProps) {
  const [open, setOpen] = useState(false);
  const panelId = `statement-${statement.period_start}`;
  return (
    <Card className="flex flex-col gap-4 p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm font-semibold">
            {cycleRangeLabel(statement.period_start, statement.closing_date)}
          </span>
          <span className="text-xs text-muted">
            Fecha em {formatDayMonth(statement.closing_date)} · vence em {formatDayMonth(statement.due_date)}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip
            label={statementStatusLabel(statement.status)}
            tone={statement.status === "paid" ? "success" : "neutral"}
          />
          <Chip label={statementTypeLabel(statement.type)} />
          <span className="text-base font-semibold tabular-nums">
            {formatMoney(decimalToCents(statement.purchases_total))}
          </span>
        </div>
      </div>
      <DifferenceNote statement={statement} />
      <PaidNote statement={statement} />
      <div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((current) => !current)}
          className="rounded-full px-1 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          {open ? "Fechar compras" : "Ver compras"}
        </button>
      </div>
      {open ? (
        <div id={panelId} className="flex flex-col gap-5 border-t border-black/5 pt-4">
          <PurchasesOf cardId={card.id} periodStart={statement.period_start} token={token} />
          {statement.payable ? (
            <StatementPaymentForm
              cardId={card.id}
              cardLinkedAccountId={card.account_id}
              statement={statement}
              accounts={accounts}
              token={token}
              onPaid={onPaid}
            />
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}

function PurchasesOf({ cardId, periodStart, token }: { cardId: string; periodStart: string; token: string | null }) {
  const detail = useStatementDetail(cardId, periodStart, token);
  if (detail.status === "loading") return <p className="text-sm text-muted">Carregando compras…</p>;
  if (detail.status === "error") {
    return (
      <p role="alert" className="text-sm text-danger">
        {detail.message}
      </p>
    );
  }
  if (detail.status === "unauthenticated") return null;
  return <StatementDetail purchases={detail.data.purchases} />;
}

function DifferenceNote({ statement }: { statement: CardStatement }) {
  if (statement.difference === null) return null;
  const differenceCents = decimalToCents(statement.difference);
  if (differenceCents === 0) {
    return <p className="text-xs text-success">Total confere com o PDF importado.</p>;
  }
  return (
    <p className="rounded-2xl bg-warning-soft px-3 py-2 text-sm text-warning">
      Diferença de {formatMoney(differenceCents)} em relação ao total do PDF.
    </p>
  );
}

function PaidNote({ statement }: { statement: CardStatement }) {
  if (statement.status !== "paid" || statement.paid_at === null) return null;
  return <p className="text-sm text-success">Paga em {formatDayMonth(statement.paid_at)}.</p>;
}
