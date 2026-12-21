import { useState, type DragEvent } from "react";
import { PaperclipIcon, SendIcon } from "@/domains/finance/components/assistant-icons";
import { AssistantInvoicePicker } from "@/domains/finance/components/assistant-invoice-picker";
import { pdfFromDrop } from "@/domains/finance/utils/invoice-selection.util";
import type { AccountItem, CardItem } from "@/domains/finance/types/finance-api.types";
import type { RemoteState } from "@/shared/types";
import { SelectField } from "@/shared/ui/select-field";
import { cn } from "@/shared/utils/cn.util";

interface AssistantComposerProps {
  draft: string;
  onDraftChange: (value: string) => void;
  file: File | null;
  onAttach: (file: File | null) => void;
  accounts: RemoteState<AccountItem[]>;
  accountId: string;
  onAccountChange: (id: string) => void;
  cards: RemoteState<CardItem[]>;
  invoice: AssistantInvoice;
  canSend: boolean;
  pending: boolean;
  onSend: () => void;
  onCancel: () => void;
}

export interface AssistantInvoice {
  cardId: string;
  cycle: string;
  message: string | null;
  onCardChange: (id: string) => void;
  onCycleChange: (value: string) => void;
}

export function AssistantComposer({
  draft,
  onDraftChange,
  file,
  onAttach,
  accounts,
  accountId,
  onAccountChange,
  cards,
  invoice,
  canSend,
  pending,
  onSend,
  onCancel,
}: AssistantComposerProps) {
  const [dragging, setDragging] = useState(false);

  function handleDrop(event: DragEvent<HTMLFormElement>) {
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer.files);
    const dropped = pdfFromDrop(files) ?? files[0] ?? null;
    if (dropped !== null) onAttach(dropped);
  }

  return (
    <form
      aria-label="Enviar ao assistente"
      aria-describedby="assistant-drop-hint"
      onSubmit={(event) => {
        event.preventDefault();
        onSend();
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className="flex flex-col gap-2"
    >
      <p id="assistant-drop-hint" className={dragging ? "text-xs font-medium text-primary" : "sr-only"}>
        {dragging ? "Solte o PDF para anexar ao assistente." : "Arraste um PDF para cá ou use o clipe para anexar."}
      </p>
      {file === null ? null : (
        <StagedFile
          file={file}
          accounts={accounts}
          accountId={accountId}
          onAccountChange={onAccountChange}
          cards={cards}
          invoice={invoice}
          onRemove={() => onAttach(null)}
        />
      )}
      <div
        className={cn(
          "flex items-center gap-1 rounded-full bg-surface-raised p-1.5 shadow-soft",
          dragging && "ring-2 ring-accent",
        )}
      >
        <label
          className={cn(
            "flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted hover:text-ink",
            "focus-within:outline-2 focus-within:outline-primary",
          )}
        >
          <span className="sr-only">Anexar extrato em PDF</span>
          <PaperclipIcon />
          <input
            type="file"
            accept="application/pdf"
            className="sr-only"
            onChange={(event) => {
              onAttach(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />
        </label>
        <label className="flex min-w-0 flex-1">
          <span className="sr-only">Mensagem</span>
          <input
            type="text"
            value={draft}
            maxLength={2000}
            placeholder="Pergunte ou descreva um gasto"
            onChange={(event) => onDraftChange(event.target.value)}
            className="min-w-0 flex-1 bg-transparent px-2 text-sm outline-none placeholder:text-muted"
          />
        </label>
        {pending ? (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Parar resposta"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent shadow-soft"
          >
            <span aria-hidden="true" className="size-3 rounded-sm bg-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Enviar"
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent shadow-soft",
              "transition-opacity disabled:opacity-40",
            )}
          >
            <SendIcon />
          </button>
        )}
      </div>
    </form>
  );
}

interface StagedFileProps {
  file: File;
  accounts: RemoteState<AccountItem[]>;
  accountId: string;
  onAccountChange: (id: string) => void;
  cards: RemoteState<CardItem[]>;
  invoice: AssistantInvoice;
  onRemove: () => void;
}

function StagedFile({ file, accounts, accountId, onAccountChange, cards, invoice, onRemove }: StagedFileProps) {
  return (
    <div className="flex flex-col gap-2 rounded-card bg-surface-raised p-3 shadow-soft">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="min-w-0 truncate font-medium">{file.name}</span>
        <button type="button" onClick={onRemove} className="shrink-0 text-xs font-semibold text-muted hover:text-ink">
          Remover PDF
        </button>
      </div>
      <AccountPicker accounts={accounts} accountId={accountId} onAccountChange={onAccountChange} />
      {accountId === "" ? null : (
        <AssistantInvoicePicker
          cards={cards}
          accountId={accountId}
          cardId={invoice.cardId}
          cycle={invoice.cycle}
          message={invoice.message}
          onCardChange={invoice.onCardChange}
          onCycleChange={invoice.onCycleChange}
        />
      )}
      <p className="text-xs text-muted">Nada é salvo antes da sua confirmação.</p>
    </div>
  );
}

function AccountPicker({
  accounts,
  accountId,
  onAccountChange,
}: Pick<StagedFileProps, "accounts" | "accountId" | "onAccountChange">) {
  if (accounts.status === "error")
    return (
      <p role="alert" className="text-xs text-danger">
        {accounts.message}
      </p>
    );
  if (accounts.status === "loading") return <p className="text-xs text-muted">Carregando contas…</p>;
  if (accounts.status !== "ready") return null;
  if (accounts.data.length === 0) {
    return <p className="text-xs text-muted">Cadastre uma conta antes de enviar o PDF.</p>;
  }
  return (
    <SelectField
      label="Conta do extrato"
      value={accountId}
      required
      onChange={(event) => onAccountChange(event.target.value)}
    >
      <option value="">Escolha a conta</option>
      {accounts.data.map((account) => (
        <option key={account.id} value={account.id}>
          {account.name}
        </option>
      ))}
    </SelectField>
  );
}
