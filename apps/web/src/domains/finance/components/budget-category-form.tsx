"use client";

import { useState, type FormEvent } from "react";
import { postBudgetCategory, type CategoryCreateResult } from "@/domains/finance/hooks/use-budget-editor";
import { validateCategoryName } from "@/domains/finance/utils/budget-category-name.util";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { TextField } from "@/shared/ui/text-field";

interface BudgetCategoryFormProps {
  token: string | null;
  onSaved: () => void;
  onCancel: () => void;
}

const FAILURE_MESSAGES: Record<Exclude<CategoryCreateResult, "saved">, string> = {
  duplicate: "Já existe uma categoria com este nome.",
  invalid: "Use um nome com 1 a 40 caracteres.",
  failed: "Não foi possível criar a categoria.",
};

export function BudgetCategoryForm({ token, onSaved, onCancel }: BudgetCategoryFormProps) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateCategoryName(name);
    if (validation !== null) {
      setError(validation);
      return;
    }
    setError(null);
    setPending(true);
    const result = await postBudgetCategory(name.trim(), token);
    setPending(false);
    if (result === "saved") {
      setName("");
      onSaved();
      return;
    }
    setError(FAILURE_MESSAGES[result]);
  }

  return (
    <Card>
      <form onSubmit={handleSubmit} aria-label="Nova categoria" aria-busy={pending} className="flex flex-col gap-3">
        <TextField
          label="Nome da categoria"
          value={name}
          maxLength={80}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={error === null ? undefined : true}
          required
        />
        {error === null ? null : (
          <p role="alert" className="text-xs text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? "Criando…" : "Criar categoria"}
          </Button>
          <Button variant="secondary" onClick={onCancel}>
            Cancelar
          </Button>
        </div>
      </form>
    </Card>
  );
}
