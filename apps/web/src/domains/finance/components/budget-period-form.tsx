"use client";

import { useState, type FormEvent } from "react";
import { useBudgetEditor } from "@/domains/finance/hooks/use-budget-editor";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";

interface BudgetPeriodFormProps {
  startDay: number;
  token: string | null;
  onSaved: () => void;
}

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

export function BudgetPeriodForm({ startDay, token, onSaved }: BudgetPeriodFormProps) {
  const [day, setDay] = useState(String(startDay));
  const editor = useBudgetEditor(token);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await editor.saveStartDay(Number(day));
    if (saved) onSaved();
  }

  return (
    <Card>
      <form onSubmit={handleSubmit} aria-label="Período do orçamento" className="flex flex-col gap-3 text-sm">
        <label className="flex flex-col gap-1.5 font-medium">
          Início do período (dia do mês)
          <select
            value={day}
            onChange={(event) => setDay(event.target.value)}
            className="rounded-2xl bg-surface px-4 py-3 font-normal shadow-soft"
          >
            {DAYS.map((value) => (
              <option key={value} value={value}>
                Dia {value}
              </option>
            ))}
          </select>
        </label>
        {editor.message === null ? null : (
          <p role="alert" className="text-xs text-danger">
            {editor.message}
          </p>
        )}
        <Button type="submit" disabled={editor.pending}>
          Salvar período
        </Button>
      </form>
    </Card>
  );
}
