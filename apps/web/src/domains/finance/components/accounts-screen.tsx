"use client";

import Link from "next/link";
import { useState } from "react";
import { AccountsSkeleton } from "@/domains/finance/components/page-skeletons";
import { CreateAccountForm } from "@/domains/finance/components/create-account-form";
import { useAccounts } from "@/domains/finance/hooks/use-accounts";
import { ACCOUNT_TYPE_LABELS } from "@/domains/finance/utils/account-form.util";
import { decimalToCents } from "@/domains/finance/utils/format.util";
import type { AccountItem } from "@/domains/finance/types/finance-api.types";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Chip } from "@/shared/ui/chip";
import { IconBadge } from "@/shared/ui/icon-badge";
import { Modal } from "@/shared/ui/modal";
import { PageHeader } from "@/shared/ui/page-header";
import { TextField } from "@/shared/ui/text-field";
import { formatMoney } from "@/shared/utils/format.util";
import type { RemoteState } from "@/shared/types";

interface AccountsScreenProps {
  token: string | null;
}

export function AccountsScreen({ token }: AccountsScreenProps) {
  const [institutionFilter, setInstitutionFilter] = useState("");
  const [creating, setCreating] = useState(false);
  const { state } = useAccounts(token, institutionFilter);

  function closeCreate() {
    setCreating(false);
  }

  return (
    <section aria-labelledby="accounts-title" className="flex flex-col gap-6">
      <PageHeader
        titleId="accounts-title"
        title="Contas"
        description="Saldo real pelo saldo inicial informado, e saldo projetado com as faturas dos cartões vinculados."
      />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="w-full max-w-sm">
          <TextField
            id="accounts-institution-filter"
            type="search"
            label="Filtrar por instituição"
            value={institutionFilter}
            onChange={(event) => setInstitutionFilter(event.target.value)}
          />
        </div>
        <Button onClick={() => setCreating(true)}>Nova conta</Button>
      </div>
      <AccountList state={state} filtered={institutionFilter.trim() !== ""} onCreate={() => setCreating(true)} />
      <Modal open={creating} title="Cadastrar conta" onClose={closeCreate}>
        <button
          type="button"
          aria-label="Fechar"
          onClick={closeCreate}
          className="absolute right-3 top-3 inline-flex size-9 items-center justify-center rounded-full text-muted hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span aria-hidden="true" className="text-lg leading-none">
            ×
          </span>
        </button>
        <CreateAccountForm token={token} onCreated={closeCreate} onCancel={closeCreate} />
      </Modal>
    </section>
  );
}

export function AccountList({
  state,
  filtered,
  onCreate,
}: {
  state: RemoteState<AccountItem[]>;
  filtered: boolean;
  onCreate: () => void;
}) {
  switch (state.status) {
    case "ready":
      return <AccountGrid accounts={state.data} filtered={filtered} onCreate={onCreate} />;
    case "loading":
      return <AccountsSkeleton />;
    case "unauthenticated":
      return <p>Entre para ver suas contas.</p>;
    case "error":
      return (
        <p role="alert" className="rounded-card bg-danger-soft p-4 text-sm text-danger">
          {state.message}
        </p>
      );
  }
}

function AccountGrid({
  accounts,
  filtered,
  onCreate,
}: {
  accounts: AccountItem[];
  filtered: boolean;
  onCreate: () => void;
}) {
  if (accounts.length === 0) {
    if (filtered) return <p>Nenhuma conta encontrada para este filtro.</p>;
    return (
      <div className="flex flex-col items-start gap-3">
        <p>Você ainda não tem contas. Cadastre a primeira.</p>
        <Button onClick={onCreate}>Nova conta</Button>
      </div>
    );
  }
  return (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {accounts.map((account) => (
        <li key={account.id}>
          <Link
            href={`/accounts/${account.id}`}
            className="block rounded-card focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Card className="flex h-full flex-col gap-4 transition-transform hover:-translate-y-0.5 motion-reduce:transform-none">
              <div className="flex items-center gap-3">
                <IconBadge name="bank" />
                <div className="flex min-w-0 flex-col">
                  <h2 className="truncate text-base font-semibold">{account.name}</h2>
                  <span className="truncate text-sm text-muted">{account.institution ?? "Sem instituição"}</span>
                </div>
              </div>
              <Chip label={ACCOUNT_TYPE_LABELS[account.type]} className="w-fit" />
              <dl className="grid grid-cols-2 gap-2 text-sm tabular-nums">
                <dt className="text-muted">Saldo real</dt>
                <dd className="text-right font-semibold">{formatMoney(decimalToCents(account.actual_balance))}</dd>
                <dt className="text-muted">Saldo projetado</dt>
                <dd className="text-right font-semibold">{formatMoney(decimalToCents(account.projected_balance))}</dd>
              </dl>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}
