"use client";

import { useState, type FormEvent } from "react";
import { useBudgetEditor } from "@/domains/finance/hooks/use-budget-editor";
import type { Envelope } from "@/domains/finance/utils/budget-envelope.util";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/text-field";

interface BudgetLimitFormProps {
  envelope: Envelope;
  token: string | null;
  onSaved: () => void;
  onCancel: () => void;
}

type ReserveMode = "automatic" | "confirmation";

export function BudgetLimitForm({ envelope, token, onSaved, onCancel }: BudgetLimitFormProps) {
  const current = envelope.budget;
  const [limit, setLimit] = useState(current === null ? "" : current.limit);
  const [windowMonths, setWindowMonths] = useState(String(current?.carryover_window_months ?? 3));
  const [reserveMode, setReserveMode] = useState<ReserveMode>(current?.reserve_mode ?? "confirmation");
  const [formError, setFormError] = useState<string | null>(null);
  const editor = useBudgetEditor(token);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeLimit(limit);
    if (normalized === null) {
      setFormError("Informe um valor válido, por exemplo 800,00.");
      return;
    }
    setFormError(null);
    const saved = await editor.saveCategory({
      category: envelope.category,
      limit: normalized,
      carryoverWindowMonths: Number(windowMonths),
      reserveMode,
    });
    if (saved) onSaved();
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Editar limite"
      aria-busy={editor.pending}
      className="flex flex-col gap-3 border-t border-black/5 pt-3"
    >
      <TextField
        label="Limite mensal (R$)"
        inputMode="decimal"
        value={limit}
        onChange={(event) => setLimit(event.target.value)}
        required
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
      {formError === null ? null : <p className="text-xs text-danger">{formError}</p>}
      {editor.message === null ? null : (
        <p role="alert" className="text-xs text-danger">
          {editor.message}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={editor.pending}>
          {editor.pending ? "Salvando…" : "Salvar"}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function normalizeLimit(input: string): string | null {
  const compact = input.trim().replace(/\s/g, "");
  const decimal = compact.includes(",") ? compact.replace(/\./g, "").replace(",", ".") : compact;
  return /^\d+(\.\d{1,2})?$/.test(decimal) ? decimal : null;
}
