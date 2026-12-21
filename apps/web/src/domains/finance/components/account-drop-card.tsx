import { useState, type ChangeEvent, type DragEvent } from "react";
import type { InferRequestType } from "hono/client";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import { cn } from "@/shared/utils/cn.util";
import type { CardItem } from "@/domains/finance/types/finance-api.types";
import {
  cardsForAccount,
  invoiceFieldsOf,
  type InvoiceFields,
  type InvoiceSelection,
} from "@/domains/finance/utils/invoice-selection.util";

type UploadFile = InferRequestType<ReturnType<typeof createApiClient>["imports"]["$post"]>["form"]["file"];

export interface DropAccount {
  id: string;
  name: string;
  institution: string;
}

export type UploadOutcome =
  | { ok: true; importId: string; fileName: string; accountName: string; conflict?: true }
  | { ok: false; message: string };

const CONFLICT_NOTICE = "Já existe um extrato deste período para este cartão. Resolva na revisão antes de salvar.";

interface AccountDropCardProps {
  account: DropAccount | null;
  cards: CardItem[];
  token: string | null;
  onAddAccount: () => void;
  onUploaded: (outcome: UploadOutcome) => void;
}

export function AccountDropCard({ account, cards, token, onAddAccount, onUploaded }: AccountDropCardProps) {
  const [dragging, setDragging] = useState(false);
  const [sending, setSending] = useState(0);
  const [invoice, setInvoice] = useState<InvoiceSelection>({ cardId: "", cycle: "" });
  const [notice, setNotice] = useState<string | null>(null);
  const name = account?.name ?? "Novo banco";
  const hintId = `drop-hint-${account?.id ?? "new"}`;
  const linkedCards = account === null ? [] : cardsForAccount(cards, account.id);

  function receive(files: File[]) {
    if (account === null) {
      onAddAccount();
      return;
    }
    const fields = invoiceFieldsOf(invoice);
    if (!fields.ok) {
      setNotice(fields.message);
      return;
    }
    setNotice(null);
    for (const file of files) {
      setSending((count) => count + 1);
      void uploadToAccount(file, account, token, fields.fields).then((outcome) => {
        setSending((count) => count - 1);
        if (outcome.ok && outcome.conflict === true) setNotice(CONFLICT_NOTICE);
        onUploaded(outcome);
      });
    }
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    receive(Array.from(event.dataTransfer.files));
  }

  function handleSelect(event: ChangeEvent<HTMLInputElement>) {
    receive(Array.from(event.target.files ?? []));
    event.target.value = "";
  }

  return (
    <article
      aria-label={name}
      aria-describedby={account === null ? undefined : hintId}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={cn(
        "flex flex-col gap-4 rounded-card border-2 border-dashed bg-surface-raised p-5 shadow-soft transition-colors",
        dragging ? "border-accent" : "border-black/15",
      )}
    >
      <header className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-full",
            "bg-white text-sm font-semibold shadow-soft",
          )}
        >
          {account === null ? "+" : account.name.charAt(0)}
        </span>
        <div className="flex min-w-0 flex-col">
          <h3 className="truncate text-base font-semibold">{name}</h3>
          <p className="truncate text-sm text-muted">
            {account === null ? "Cadastre o banco para vincular o PDF" : account.institution}
          </p>
        </div>
      </header>
      {dragging ? <p className="text-sm font-medium text-primary">Solte aqui para vincular</p> : null}
      {account === null ? null : (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-xs text-muted">
            Fatura de cartão
            <select
              value={invoice.cardId}
              onChange={(event) => setInvoice({ ...invoice, cardId: event.target.value })}
              className="rounded-lg bg-white px-3 py-2 text-sm text-ink shadow-soft"
            >
              <option value="">Extrato bancário (sem cartão)</option>
              {linkedCards.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          {invoice.cardId === "" ? null : (
            <label className="flex flex-col gap-1 text-xs text-muted">
              Início do ciclo da fatura
              <input
                type="date"
                value={invoice.cycle}
                onChange={(event) => setInvoice({ ...invoice, cycle: event.target.value })}
                className="rounded-lg bg-white px-3 py-2 text-sm text-ink shadow-soft"
              />
            </label>
          )}
        </div>
      )}
      {notice === null ? null : (
        <p role="status" className="text-sm text-warning">
          {notice}
        </p>
      )}
      {account === null ? null : (
        <p id={hintId} className="text-sm text-muted">
          Arraste o PDF para este cartão ou use Selecionar PDF. Nada é processado antes da confirmação do lote.
        </p>
      )}
      {sending > 0 ? (
        <p role="status" className="text-sm text-muted">
          Enviando {sending} arquivo(s)…
        </p>
      ) : null}
      {account === null ? (
        <button
          type="button"
          onClick={onAddAccount}
          className="self-start rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent shadow-soft"
        >
          Adicionar banco
        </button>
      ) : (
        <label
          className={cn(
            "flex cursor-pointer self-start rounded-full bg-white px-5 py-2.5 text-sm font-semibold shadow-soft",
            "focus-within:outline-primary",
          )}
        >
          Selecionar PDF
          <input type="file" accept="application/pdf" multiple onChange={handleSelect} className="sr-only" />
        </label>
      )}
    </article>
  );
}

export async function uploadToAccount(
  file: File,
  account: DropAccount,
  token: string | null,
  invoice: InvoiceFields | null = null,
  client = createApiClient(API_URL),
): Promise<UploadOutcome> {
  if (token === null) return { ok: false, message: "Entre para enviar o extrato." };
  try {
    const response = await client.imports.$post(
      { form: { file: file as unknown as UploadFile, account_id: account.id, ...invoice } },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) return { ok: false, message: await failureMessage(response) };
    const body = (await response.json()) as { id: string; status: string };
    const outcome = { ok: true as const, importId: body.id, fileName: file.name, accountName: account.name };
    return body.status === "conflict" ? { ...outcome, conflict: true } : outcome;
  } catch {
    return { ok: false, message: UPLOAD_FAILURE };
  }
}

async function failureMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: unknown };
    return typeof body.message === "string" ? body.message : UPLOAD_FAILURE;
  } catch {
    return UPLOAD_FAILURE;
  }
}

const UPLOAD_FAILURE = "Não foi possível enviar o extrato.";
