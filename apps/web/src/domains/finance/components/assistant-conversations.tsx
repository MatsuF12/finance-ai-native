"use client";

import { useState } from "react";
import type { ConversationsState } from "@/domains/finance/hooks/use-assistant-conversations";
import { Skeleton } from "@/shared/ui/skeleton";
import { cn } from "@/shared/utils/cn.util";

type Confirming = { kind: "one"; id: string } | { kind: "all" } | null;

interface AssistantConversationsProps {
  variant: "page" | "panel";
  state: ConversationsState;
  activeId: string | null;
  disabled: boolean;
  onNew: () => void;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
  onRemoveAll: () => void;
  onRetry: () => void;
}

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const DAY_MS = 86_400_000;

export function conversationDateLabel(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS);
  if (days === 0) return "hoje";
  if (days === 1) return "ontem";
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function AssistantConversations({
  variant,
  state,
  activeId,
  disabled,
  onNew,
  onOpen,
  onRemove,
  onRemoveAll,
  onRetry,
}: AssistantConversationsProps) {
  const [confirming, setConfirming] = useState<Confirming>(null);
  const items = state.status === "ready" ? state.items : [];

  return (
    <section
      aria-label="Conversas"
      className={cn(
        "flex min-h-0 flex-col gap-2",
        variant === "page"
          ? "max-h-56 w-full shrink-0 overflow-y-auto border-b border-black/5 pb-3 lg:max-h-none lg:w-56 lg:border-r lg:border-b-0 lg:pb-0 lg:pr-3"
          : "max-h-56 overflow-y-auto",
      )}
    >
      <button
        type="button"
        onClick={onNew}
        disabled={disabled}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 self-start rounded-full bg-surface-raised px-3 text-sm font-semibold text-ink shadow-soft transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
      >
        <PlusIcon />
        Nova conversa
      </button>
      {state.status === "loading" ? <LoadingRows /> : null}
      {state.status === "error" ? (
        <div role="alert" className="flex flex-col items-start gap-1 text-sm">
          <p className="text-danger">{state.message}</p>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-full px-2 py-1 text-xs font-semibold text-ink underline underline-offset-2 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Tentar de novo
          </button>
        </div>
      ) : null}
      {state.status === "ready" && items.length === 0 ? (
        <p className="px-2 py-1 text-sm text-muted">Nenhuma conversa ainda. Faça sua primeira pergunta.</p>
      ) : null}
      {items.length > 0 ? (
        <ul className="flex animate-panel-in flex-col gap-0.5">
          {items.map((item) => {
            const active = item.id === activeId;
            return (
              <li key={item.id} className="group flex flex-col">
                <div
                  className={cn(
                    "flex h-9 items-center gap-1 rounded-lg pr-1 pl-2 transition-colors",
                    active ? "bg-surface-raised shadow-soft" : "hover:bg-surface",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onOpen(item.id)}
                    disabled={disabled}
                    title={item.title}
                    aria-current={active ? "true" : undefined}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded text-left text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                  >
                    <span className={cn("min-w-0 flex-1 truncate", active && "font-semibold")}>{item.title}</span>
                    <span className="shrink-0 text-xs text-muted">{conversationDateLabel(item.updatedAt)}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Apagar conversa ${item.title}`}
                    title="Apagar conversa"
                    onClick={() => setConfirming({ kind: "one", id: item.id })}
                    disabled={disabled}
                    className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 hover:text-danger focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <TrashIcon />
                  </button>
                </div>
                {confirming?.kind === "one" && confirming.id === item.id ? (
                  <DeleteConfirm
                    question="Apagar esta conversa?"
                    onConfirm={() => {
                      setConfirming(null);
                      onRemove(item.id);
                    }}
                    onCancel={() => setConfirming(null)}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {items.length > 0 ? (
        <div className="mt-auto flex flex-col gap-2 border-t border-black/5 pt-2">
          <button
            type="button"
            onClick={() => setConfirming({ kind: "all" })}
            disabled={disabled}
            className="self-start rounded-full px-2 py-1 text-xs font-semibold text-muted hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
          >
            Apagar todas
          </button>
          {confirming?.kind === "all" ? (
            <DeleteConfirm
              question="Apagar todas as conversas? Isso não pode ser desfeito."
              onConfirm={() => {
                setConfirming(null);
                onRemoveAll();
              }}
              onCancel={() => setConfirming(null)}
            />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function LoadingRows() {
  return (
    <div role="status" className="flex flex-col gap-0.5">
      <span className="sr-only">Carregando conversas…</span>
      <Skeleton className="h-9 rounded-lg" />
      <Skeleton className="h-9 rounded-lg" />
      <Skeleton className="h-9 rounded-lg" />
    </div>
  );
}

export function DeleteConfirm({
  question,
  onConfirm,
  onCancel,
}: {
  question: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      role="group"
      aria-label="Confirmação"
      className="flex flex-col gap-2 rounded-lg bg-surface-raised p-2 shadow-soft"
    >
      <p className="text-xs text-ink">{question}</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-full bg-danger px-3 py-1 text-xs font-semibold text-white"
        >
          Apagar
        </button>
        <button type="button" onClick={onCancel} className="rounded-full px-3 py-1 text-xs font-semibold text-muted">
          Cancelar
        </button>
      </div>
    </div>
  );
}

function PlusIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      aria-hidden="true"
      className="size-3.5"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-4"
    >
      <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
    </svg>
  );
}
