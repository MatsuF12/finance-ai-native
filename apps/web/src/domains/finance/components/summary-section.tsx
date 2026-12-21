"use client";

import { useState, type ReactNode } from "react";
import { RemoteView } from "@/domains/finance/components/remote-view";
import { SummaryList } from "@/domains/finance/components/summary-list";
import { Skeleton } from "@/shared/ui/skeleton";
import { groupSummaries, type SummaryPeriod } from "@/domains/finance/utils/summary-period.util";
import type { SummaryItem } from "@/domains/finance/types/finance-api.types";
import { SegmentedControl, type SegmentOption } from "@/shared/ui/segmented-control";
import type { RemoteState } from "@/shared/types";

interface SummarySectionProps {
  summaries: RemoteState<SummaryItem[]>;
  children: ReactNode;
}

export function SummarySection({ summaries, children }: SummarySectionProps) {
  const [period, setPeriod] = useState<SummaryPeriod>("monthly");
  return (
    <section aria-labelledby="summary-period-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="summary-period-title" className="text-lg font-semibold">
          Resumo
        </h2>
        <SegmentedControl label="Período do resumo" options={PERIOD_OPTIONS} value={period} onChange={setPeriod} />
      </div>
      <RemoteView state={summaries} skeleton={<Skeleton className="h-12" />}>
        {(items) => <SummaryList items={groupSummaries(items, period)} />}
      </RemoteView>
      <div className="stagger grid gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

const PERIOD_OPTIONS: readonly SegmentOption<SummaryPeriod>[] = [
  { value: "daily", label: "Diário" },
  { value: "weekly", label: "Semanal" },
  { value: "monthly", label: "Mensal" },
];
