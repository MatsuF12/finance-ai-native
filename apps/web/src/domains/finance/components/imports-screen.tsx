"use client";

import { useState } from "react";
import { AccountDropCard } from "@/domains/finance/components/account-drop-card";
import { CreateAccountForm } from "@/domains/finance/components/create-account-form";
import { ImportBatchBar } from "@/domains/finance/components/import-batch-bar";
import { ImportList } from "@/domains/finance/components/import-list";
import { ImportReviewSection } from "@/domains/finance/components/import-review-section";
import { useAccounts } from "@/domains/finance/hooks/use-accounts";
import { useImportSession, type ImportSessionEvent } from "@/domains/finance/hooks/use-import-session";
import { useImports } from "@/domains/finance/hooks/use-imports";

interface ImportsScreenProps {
  token: string | null;
}

export function ImportsScreen({ token }: ImportsScreenProps) {
  const { state: accounts, reload } = useAccounts(token, "");
  const { session, dispatch } = useImportSession();
  const { state: imports, reload: reloadImports } = useImports(token);
  const [addingBank, setAddingBank] = useState(false);
  const bankAccounts = accounts.status === "ready" ? accounts.data : [];

  // Every change of the session can change a status in the list, so the list reloads with it.
  function applyEvent(event: ImportSessionEvent) {
    dispatch(event);
    reloadImports();
  }

  return (
    <section aria-labelledby="imports-title">
      <h1 id="imports-title">Importar</h1>
      <p>Solte o PDF do extrato no card do banco. Nada é processado antes da confirmação.</p>
      <div>
        {bankAccounts.map((account) => (
          <AccountDropCard
            key={account.id}
            account={{ id: account.id, name: account.name, institution: account.institution ?? "Sem instituição" }}
            token={token}
            onAddAccount={() => setAddingBank(true)}
            onUploaded={(outcome) => applyEvent({ type: "uploaded", outcome })}
          />
        ))}
        <AccountDropCard
          account={null}
          token={token}
          onAddAccount={() => setAddingBank(true)}
          onUploaded={(outcome) => applyEvent({ type: "uploaded", outcome })}
        />
      </div>
      {addingBank ? (
        <CreateAccountForm
          token={token}
          onCreated={() => {
            setAddingBank(false);
            reload();
          }}
        />
      ) : null}
      {session.message === null ? null : <p role="alert">{session.message}</p>}
      <ImportBatchBar
        importIds={session.queue}
        token={token}
        onConfirmed={(outcome) => applyEvent({ type: "confirmed", outcome })}
      />
      {session.reviews.map((item) => (
        <ImportReviewSection
          key={item.id}
          item={item}
          token={token}
          onSaved={(importId) => applyEvent({ type: "saved", importId })}
        />
      ))}
      <h2>Importações</h2>
      <ImportList state={imports} />
    </section>
  );
}
