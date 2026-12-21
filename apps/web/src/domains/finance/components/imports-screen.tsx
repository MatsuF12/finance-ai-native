"use client";

import Link from "next/link";
import { useState } from "react";
import { AccountDropCard } from "@/domains/finance/components/account-drop-card";
import { CreateAccountForm } from "@/domains/finance/components/create-account-form";
import { ImportBatchBar } from "@/domains/finance/components/import-batch-bar";
import { ImportList } from "@/domains/finance/components/import-list";
import { ImportsSkeleton } from "@/domains/finance/components/page-skeletons";
import { useAccounts } from "@/domains/finance/hooks/use-accounts";
import { useCards } from "@/domains/finance/hooks/use-cards";
import { useImportSession, type ImportSessionEvent } from "@/domains/finance/hooks/use-import-session";
import { useImports } from "@/domains/finance/hooks/use-imports";
import { Modal } from "@/shared/ui/modal";

interface ImportsScreenProps {
  token: string | null;
}

export function ImportsScreen({ token }: ImportsScreenProps) {
  const { state: accounts } = useAccounts(token, "");
  const cardState = useCards(token).state;
  const cards = cardState.status === "ready" ? cardState.data : [];
  const { session, dispatch } = useImportSession();
  const { state: imports, reload: reloadImports } = useImports(token);
  const [addingBank, setAddingBank] = useState(false);
  const bankAccounts = accounts.status === "ready" ? accounts.data : [];

  function closeAddBank() {
    setAddingBank(false);
  }

  function applyEvent(event: ImportSessionEvent) {
    dispatch(event);
    reloadImports();
  }

  return (
    <section aria-labelledby="imports-title" className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 id="imports-title" className="page-title">
          Importar extrato em PDF
        </h1>
        <p className="text-sm text-muted">
          Arraste cada PDF para o card do banco correspondente. Nada é processado antes da confirmação.
        </p>
        <div className="flex flex-wrap gap-4">
          <Link href="/" className="w-fit text-sm font-medium text-primary underline-offset-4 hover:underline">
            ← Voltar ao painel
          </Link>
          <Link href="/transfers" className="w-fit text-sm font-medium text-primary underline-offset-4 hover:underline">
            Ver transferências pendentes
          </Link>
        </div>
      </header>
      {accounts.status === "error" ? <p role="alert">{accounts.message}</p> : null}
      {accounts.status === "loading" ? (
        <ImportsSkeleton />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {bankAccounts.map((account) => (
            <AccountDropCard
              key={account.id}
              account={{ id: account.id, name: account.name, institution: account.institution ?? "Sem instituição" }}
              cards={cards}
              token={token}
              onAddAccount={() => setAddingBank(true)}
              onUploaded={(outcome) => applyEvent({ type: "uploaded", outcome })}
            />
          ))}
          <AccountDropCard
            account={null}
            cards={cards}
            token={token}
            onAddAccount={() => setAddingBank(true)}
            onUploaded={(outcome) => applyEvent({ type: "uploaded", outcome })}
          />
        </div>
      )}
      <Modal open={addingBank} title="Adicionar banco" onClose={closeAddBank}>
        <button
          type="button"
          aria-label="Fechar"
          onClick={closeAddBank}
          className="absolute right-3 top-3 inline-flex size-9 items-center justify-center rounded-full text-muted hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span aria-hidden="true" className="text-lg leading-none">
            ×
          </span>
        </button>
        <CreateAccountForm token={token} onCreated={closeAddBank} onCancel={closeAddBank} />
      </Modal>
      {session.message === null ? null : <p role="alert">{session.message}</p>}
      <ImportBatchBar
        queue={session.queue}
        token={token}
        onConfirmed={(outcome) => applyEvent({ type: "confirmed", outcome })}
        onDiscarded={(outcome) => applyEvent({ type: "discarded", outcome })}
      />
      <section aria-labelledby="imports-list-title" className="flex flex-col gap-3">
        <h2 id="imports-list-title" className="text-lg font-semibold">
          Importações
        </h2>
        <ImportList state={imports} token={token} onConfirmed={reloadImports} />
      </section>
    </section>
  );
}
