"use client";

import { useState } from "react";
import { BudgetCategoryForm } from "@/domains/finance/components/budget-category-form";
import { BudgetEnvelope } from "@/domains/finance/components/budget-envelope";
import { BudgetPeriodForm } from "@/domains/finance/components/budget-period-form";
import { RemoteView } from "@/domains/finance/components/remote-view";
import { ReservePanel } from "@/domains/finance/components/reserve-panel";
import { useBudgetPage } from "@/domains/finance/hooks/use-budget-page";
import { budgetPeriodOf, addDays, localIsoDate } from "@/domains/finance/utils/budget-period.util";
import { envelopesOf } from "@/domains/finance/utils/budget-envelope.util";
import { decimalToCents, formatDayMonth } from "@/domains/finance/utils/format.util";
import type { BudgetOverviewBody } from "@/domains/finance/types/finance-api.types";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { formatMoney } from "@/shared/utils/format.util";

interface BudgetScreenProps {
  competenceMonth: string;
  token: string | null;
}

export function BudgetScreen({ competenceMonth, token }: BudgetScreenProps) {
  const [now] = useState(() => new Date());
  const { state, reload } = useBudgetPage(competenceMonth, token);
  const loading = state.status === "loading";

  return (
    <section aria-labelledby="budget-title" aria-busy={loading} className="flex flex-col gap-6">
      <h1 id="budget-title" className="text-2xl font-semibold">
        Orçamento
      </h1>
      {loading ? (
        <p role="status" className="sr-only">
          Carregando orçamento.
        </p>
      ) : null}
      <RemoteView state={state} skeletonClassName="h-40">
        {(overview) => <BudgetContent overview={overview} now={now} token={token} onSaved={reload} />}
      </RemoteView>
    </section>
  );
}

interface BudgetContentProps {
  overview: BudgetOverviewBody;
  now: Date;
  token: string | null;
  onSaved: () => void;
}

function BudgetContent({ overview, now, token, onSaved }: BudgetContentProps) {
  const { budget, categories, reserve } = overview;
  const today = localIsoDate(now);
  const period = budgetPeriodOf(today, budget.period.start_day);
  const [creating, setCreating] = useState(false);
  const envelopes = envelopesOf(overview.category_names, budget.categories, categories);
  const limitTotalCents = sum(budget.categories.map((item) => decimalToCents(item.limit)));
  const spentTotalCents = sum(categories.map((item) => decimalToCents(item.spent)));
  const reserveCents = decimalToCents(budget.period.reserve_balance);

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted">
        Período: {formatDayMonth(period.from)} a {formatDayMonth(addDays(period.until, -1))}
      </p>
      <Card className="grid gap-3 text-sm sm:grid-cols-3">
        <span>
          Limite total <strong className="tabular-nums">{formatMoney(limitTotalCents)}</strong>
        </span>
        <span>
          Gasto <strong className="tabular-nums">{formatMoney(spentTotalCents)}</strong>
        </span>
        <span>
          Reserva central <strong className="tabular-nums">{formatMoney(reserveCents)}</strong>
        </span>
      </Card>
      <ReservePanel state={{ status: "ready", data: reserve }} />
      <div className="flex flex-wrap justify-end">
        <Button variant="secondary" onClick={() => setCreating((current) => !current)} aria-expanded={creating}>
          Nova categoria
        </Button>
      </div>
      {creating ? (
        <BudgetCategoryForm
          token={token}
          onSaved={() => {
            setCreating(false);
            onSaved();
          }}
          onCancel={() => setCreating(false)}
        />
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {envelopes.map((envelope) => (
            <li key={envelope.category}>
              <BudgetEnvelope envelope={envelope} token={token} onSaved={onSaved} />
            </li>
          ))}
        </ul>
        <aside className="flex flex-col gap-4">
          <BudgetPeriodForm startDay={budget.period.start_day} token={token} onSaved={onSaved} />
        </aside>
      </div>
    </div>
  );
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
