"use client";

import { useState, type FormEvent } from "react";
import {
  postBudgetCategory,
  putCategoryBudget,
  type CategoryCreateResult,
} from "@/domains/finance/hooks/use-budget-editor";
import type { Envelope } from "@/domains/finance/utils/budget-envelope.util";
import { validateCategoryName } from "@/domains/finance/utils/budget-category-name.util";
import { limitToInput, maskAmount, normalizeLimit } from "@/domains/finance/utils/budget-limit-input.util";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/text-field";

interface BudgetCategoryFormProps {
  envelope: Envelope | null;
  token: string | null;
  onSaved: () => void;
  onCancel: () => void;
}

type ReserveMode = "automatic" | "confirmation";

const SAVE_FAILURE = "Não foi possível salvar. Tente de novo.";
const LIMIT_INVALID = "Informe um valor válido, por exemplo 800,00.";
const CREATE_FAILURES: Record<Exclude<CategoryCreateResult, "saved">, string> = {
  duplicate: "Já existe uma categoria com esse nome.",
  invalid: "Use de 1 a 40 caracteres.",
  failed: SAVE_FAILURE,
};

export function BudgetCategoryForm({ envelope, token, onSaved, onCancel }: BudgetCategoryFormProps) {
  const current = envelope?.budget ?? null;
  const [name, setName] = useState("");
  const [createdName, setCreatedName] = useState<string | null>(null);
  const [limit, setLimit] = useState(current === null ? "" : limitToInput(current.limit));
  const [windowMonths, setWindowMonths] = useState(String(current?.carryover_window_months ?? 3));
  const [reserveMode, setReserveMode] = useState<ReserveMode>(current?.reserve_mode ?? "confirmation");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const editing = envelope !== null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = normalizeLimit(limit);
    if (amount === null && (editing || limit.trim() !== "")) {
      setError(LIMIT_INVALID);
      return;
    }
    const nameError = editing || createdName !== null ? null : validateCategoryName(name);
    if (nameError !== null) {
      setError(nameError);
      return;
    }
    setError(null);
    setPending(true);
    let category = envelope?.category ?? createdName;
    if (category === null) {
      const result = await postBudgetCategory(name.trim(), token);
      if (result !== "saved") {
        setPending(false);
        setError(CREATE_FAILURES[result]);
        return;
      }
      category = name.trim();
      setCreatedName(category);
    }
    if (amount !== null) {
      const saved = await putCategoryBudget(
        { category, limit: amount, carryoverWindowMonths: Number(windowMonths), reserveMode },
        token,
      );
      if (!saved) {
        setPending(false);
        setError(SAVE_FAILURE);
        return;
      }
    }
    setPending(false);
    onSaved();
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={pending} className="flex flex-col gap-3">
      {editing ? null : (
        <TextField
          label="Nome da categoria"
          value={name}
          maxLength={80}
          disabled={createdName !== null}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={error === null ? undefined : true}
        />
      )}
      <TextField
        label={editing ? "Limite mensal (R$)" : "Limite mensal (R$, opcional)"}
        inputMode="decimal"
        placeholder="5.000,00"
        value={limit}
        onChange={(event) => setLimit(maskAmount(event.target.value))}
      />
      <TextField
        label="Janela de sobra (meses)"
        type="number"
        min={1}
        max={12}
        value={windowMonths}
        onChange={(event) => setWindowMonths(event.target.value)}
        required
      />
      {editing ? (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Uso da reserva em estouro
          <select
            value={reserveMode}
            onChange={(event) => setReserveMode(event.target.value as ReserveMode)}
            className="rounded-2xl bg-surface-raised px-4 py-3 text-sm font-normal shadow-soft"
          >
            <option value="confirmation">Confirmar antes de usar</option>
            <option value="automatic">Automático</option>
          </select>
        </label>
      ) : null}
      {error === null ? null : (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : editing ? "Salvar" : "Criar categoria"}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
