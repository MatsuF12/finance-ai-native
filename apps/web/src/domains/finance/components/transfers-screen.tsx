"use client";

import { useState } from "react";
import { ClassifiedTransferRow } from "@/domains/finance/components/classified-transfer-row";
import { PendingTransferCard } from "@/domains/finance/components/pending-transfer-card";
import { TransfersSkeleton } from "@/domains/finance/components/page-skeletons";
import { RemoteView } from "@/domains/finance/components/remote-view";
import { useAccounts } from "@/domains/finance/hooks/use-accounts";
import { useTransfers } from "@/domains/finance/hooks/use-transfers";
import type { AccountItem } from "@/domains/finance/types/finance-api.types";
import {
  countTransferEntries,
  filterTransferEntries,
  type TransferEntry,
  type TransferTab,
} from "@/domains/finance/utils/transfer-entry.util";
import { NavIcon } from "@/shared/ui/app-shell/nav-icon";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { SegmentedControl, type SegmentOption } from "@/shared/ui/segmented-control";
import { Tooltip } from "@/shared/ui/tooltip";

const PAIRING_HELP =
  "Procura saídas e entradas de mesmo valor em datas próximas e as pareia como transferência entre contas. Não cria lançamento.";

interface TransfersScreenProps {
  token: string | null;
}

export function TransfersScreen({ token }: TransfersScreenProps) {
  const [tab, setTab] = useState<TransferTab>("pending");
  const transfers = useTransfers(token);
  const { state: accountState } = useAccounts(token, "");
  const accounts = accountState.status === "ready" ? accountState.data : [];

  return (
    <section aria-labelledby="transfers-title" className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 id="transfers-title" className="page-title">
            Transferências
          </h1>
          <RemoteView state={transfers.state} skeletonClassName="h-5 w-64">
            {(entries) => <Summary entries={entries} />}
          </RemoteView>
        </div>
        <Tooltip align="end" content={PAIRING_HELP}>
          {(trigger) => (
            <Button type="button" variant="secondary" {...trigger} onClick={() => void transfers.runPairing()}>
              <NavIcon name="transfer" />
              Procurar pares
            </Button>
          )}
        </Tooltip>
      </header>
      <SegmentedControl label="Filtrar transferências" options={TAB_OPTIONS} value={tab} onChange={setTab} />
      {transfers.message === null ? null : (
        <p role="status" className="text-sm text-muted">
          {transfers.message}
        </p>
      )}
      <RemoteView state={transfers.state} skeleton={<TransfersSkeleton />}>
        {(entries) => (
          <TransferList
            entries={filterTransferEntries(entries, tab)}
            tab={tab}
            accounts={accounts}
            onClassify={(id, type) => void transfers.classify(id, type)}
          />
        )}
      </RemoteView>
    </section>
  );
}

function Summary({ entries }: { entries: TransferEntry[] }) {
  const counts = countTransferEntries(entries);
  return (
    <p className="text-sm text-muted">
      {counts.pending} pendentes · {counts.internal} internas · {counts.external} externas confirmadas
    </p>
  );
}

function TransferList({
  entries,
  tab,
  accounts,
  onClassify,
}: {
  entries: TransferEntry[];
  tab: TransferTab;
  accounts: AccountItem[];
  onClassify: (id: string, type: "internal" | "external") => void;
}) {
  if (entries.length === 0) {
    return tab === "pending" ? (
      <EmptyState title="Nenhuma transferência pendente" description="Tudo classificado." />
    ) : (
      <EmptyState title="Nenhuma transferência nesta lista" description="Nada foi classificado aqui ainda." />
    );
  }
  if (tab === "pending") {
    return (
      <ul className="flex flex-col gap-3">
        {entries.map((entry) => (
          <li key={entry.transfer.id}>
            <PendingTransferCard entry={entry} accounts={accounts} onClassify={(id) => onClassify(id, "external")} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="flex flex-col divide-y divide-black/5 rounded-card bg-surface-raised shadow-soft">
      {entries.map((entry) =>
        entry.transfer.status === "pending" ? (
          <li key={entry.transfer.id} className="p-4">
            <PendingTransferCard entry={entry} accounts={accounts} onClassify={(id) => onClassify(id, "external")} />
          </li>
        ) : (
          <ClassifiedTransferRow key={entry.transfer.id} entry={entry} onClassify={onClassify} />
        ),
      )}
    </ul>
  );
}

const TAB_OPTIONS: SegmentOption<TransferTab>[] = [
  { value: "pending", label: "Pendentes" },
  { value: "internal", label: "Internas" },
  { value: "external", label: "Externas" },
  { value: "all", label: "Todas" },
];
