"use client";

import { useState } from "react";
import { CreateAccountForm } from "@/domains/finance/components/create-account-form";
import { useAccounts } from "@/domains/finance/hooks/use-accounts";
import type { AccountItem } from "@/domains/finance/types/finance-api.types";
import type { RemoteState } from "@/shared/types";

interface AccountsScreenProps {
  token: string | null;
}

export function AccountsScreen({ token }: AccountsScreenProps) {
  const [institutionFilter, setInstitutionFilter] = useState("");
  const { state, reload } = useAccounts(token, institutionFilter);

  return (
    <section aria-labelledby="accounts-title">
      <h1 id="accounts-title">Contas</h1>
      <CreateAccountForm token={token} onCreated={reload} />
      <label>
        Filtrar por instituição
        <input type="search" value={institutionFilter} onChange={(event) => setInstitutionFilter(event.target.value)} />
      </label>
      <AccountList state={state} />
    </section>
  );
}

function AccountList({ state }: { state: RemoteState<AccountItem[]> }) {
  switch (state.status) {
    case "ready":
      return <AccountRows accounts={state.data} />;
    case "loading":
      return <p>Carregando contas…</p>;
    case "unauthenticated":
      return <p>Entre para ver suas contas.</p>;
    case "error":
      return <p role="alert">{state.message}</p>;
  }
}

function AccountRows({ accounts }: { accounts: AccountItem[] }) {
  if (accounts.length === 0) return <p>Nenhuma conta encontrada.</p>;
  return (
    <ul>
      {accounts.map((account) => (
        <li key={account.id}>
          <span>{account.name}</span> <span>{account.institution ?? "Sem instituição"}</span>
        </li>
      ))}
    </ul>
  );
}
