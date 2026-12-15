"use client";

import { useState, type FormEvent } from "react";
import { useAccounts } from "@/domains/finance/hooks/use-accounts";
import { useAssistant } from "@/domains/finance/hooks/use-assistant";

interface AssistantChatProps {
  token: string | null;
}

// A PDF sent here needs its account first, the same rule as the import page (FS-48).
export function AssistantChat({ token }: AssistantChatProps) {
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [accountId, setAccountId] = useState("");
  const { state: accounts } = useAccounts(token, "");
  const assistant = useAssistant(token);
  const pendingImportId = assistant.answer?.importId ?? undefined;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await assistant.ask({ message, file, accountId: accountId === "" ? null : accountId });
  }

  return (
    <section aria-labelledby="assistant-title">
      <h1 id="assistant-title">Assistente</h1>
      <form onSubmit={handleSubmit} aria-label="Enviar ao assistente">
        <label>
          Mensagem
          <input type="text" value={message} onChange={(event) => setMessage(event.target.value)} />
        </label>
        <label>
          Extrato em PDF
          <input type="file" accept="application/pdf" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        </label>
        {file === null ? null : (
          <label>
            Conta do extrato
            <select required value={accountId} onChange={(event) => setAccountId(event.target.value)}>
              <option value="">Escolha a conta</option>
              {accounts.status === "ready"
                ? accounts.data.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.name}
                    </option>
                  ))
                : null}
            </select>
          </label>
        )}
        <button type="submit" disabled={assistant.pending}>
          Enviar
        </button>
      </form>
      {assistant.message === null ? null : <p role="alert">{assistant.message}</p>}
      {assistant.answer === null ? null : <p>{assistant.answer.reply}</p>}
      {pendingImportId === undefined ? null : (
        <button type="button" onClick={() => void assistant.confirm(pendingImportId)}>
          Confirmar importação
        </button>
      )}
    </section>
  );
}
