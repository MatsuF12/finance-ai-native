"use client";

import { useId, useState, type FormEvent } from "react";
import { createRecurringCost } from "@/domains/finance/hooks/use-commitment-writes";
import {
  EMPTY_RECURRING_FORM,
  RECURRING_MAX_MONTHS,
  recurringFormToBody,
  type RecurringFormErrors,
  type RecurringFormField,
  type RecurringFormValues,
} from "@/domains/finance/utils/recurring-form.util";
import { Button } from "@/shared/ui/button";
import { FieldBlock } from "@/shared/ui/field-block";
import { TextField } from "@/shared/ui/text-field";

interface RecurringCostFormProps {
  token: string | null;
  onSaved: () => void;
}

export function RecurringCostForm({ token, onSaved }: RecurringCostFormProps) {
  const baseId = useId();
  const [values, setValues] = useState<RecurringFormValues>(EMPTY_RECURRING_FORM);
  const [errors, setErrors] = useState<RecurringFormErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [clientKey, setClientKey] = useState(() => crypto.randomUUID());

  function update(field: RecurringFormField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const outcome = recurringFormToBody(values, clientKey);
    if (!outcome.ok) {
      setErrors(outcome.errors);
      setMessage("Revise os campos destacados.");
      return;
    }
    setErrors({});
    setPending(true);
    const result = await createRecurringCost(outcome.body, token);
    setPending(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setValues(EMPTY_RECURRING_FORM);
    setClientKey(crypto.randomUUID());
    setMessage("Custo recorrente cadastrado.");
    onSaved();
  }

  const idOf = (field: RecurringFormField) => `${baseId}-${field}`;
  const errorIdOf = (field: RecurringFormField) => `${baseId}-${field}-error`;
  const describedBy = (field: RecurringFormField) => (errors[field] === undefined ? undefined : errorIdOf(field));

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Novo custo recorrente" className="flex flex-col gap-4">
      <FieldBlock errorId={errorIdOf("description")} error={errors.description}>
        <TextField
          id={idOf("description")}
          label="Nome do custo"
          placeholder="Netflix, Claro"
          value={values.description}
          aria-invalid={errors.description !== undefined}
          aria-describedby={describedBy("description")}
          onChange={(event) => update("description", event.target.value)}
        />
      </FieldBlock>
      <div className="grid gap-4 sm:grid-cols-3">
        <FieldBlock errorId={errorIdOf("monthlyAmount")} error={errors.monthlyAmount}>
          <TextField
            id={idOf("monthlyAmount")}
            label="Valor mensal"
            inputMode="decimal"
            placeholder="39,90"
            value={values.monthlyAmount}
            aria-invalid={errors.monthlyAmount !== undefined}
            aria-describedby={describedBy("monthlyAmount")}
            onChange={(event) => update("monthlyAmount", event.target.value)}
          />
        </FieldBlock>
        <FieldBlock errorId={errorIdOf("months")} error={errors.months}>
          <TextField
            id={idOf("months")}
            label={`Meses (1 a ${RECURRING_MAX_MONTHS})`}
            type="number"
            min={1}
            max={RECURRING_MAX_MONTHS}
            value={values.months}
            aria-invalid={errors.months !== undefined}
            aria-describedby={describedBy("months")}
            onChange={(event) => update("months", event.target.value)}
          />
        </FieldBlock>
        <FieldBlock errorId={errorIdOf("firstPlannedDate")} error={errors.firstPlannedDate}>
          <TextField
            id={idOf("firstPlannedDate")}
            label="Primeiro pagamento"
            type="date"
            value={values.firstPlannedDate}
            aria-invalid={errors.firstPlannedDate !== undefined}
            aria-describedby={describedBy("firstPlannedDate")}
            onChange={(event) => update("firstPlannedDate", event.target.value)}
          />
        </FieldBlock>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          Cadastrar custo recorrente
        </Button>
        <p role="status" aria-live="polite" className="text-sm text-muted">
          {message}
        </p>
      </div>
    </form>
  );
}
