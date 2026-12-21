"use client";

import { useId, useState, type FormEvent } from "react";
import { createInstallmentPlan } from "@/domains/finance/hooks/use-card-writes";
import {
  EMPTY_INSTALLMENT_FORM,
  INSTALLMENT_MAX_COUNT,
  installmentFormToBody,
  type InstallmentFormErrors,
  type InstallmentFormField,
  type InstallmentFormValues,
} from "@/domains/finance/utils/installment-form.util";
import { Button } from "@/shared/ui/button";
import { FieldBlock } from "@/shared/ui/field-block";
import { TextField } from "@/shared/ui/text-field";

interface InstallmentPlanFormProps {
  cardId: string;
  token: string | null;
  onSaved: () => void;
}

export function InstallmentPlanForm({ cardId, token, onSaved }: InstallmentPlanFormProps) {
  const baseId = useId();
  const [values, setValues] = useState<InstallmentFormValues>(EMPTY_INSTALLMENT_FORM);
  const [errors, setErrors] = useState<InstallmentFormErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function update(field: InstallmentFormField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const outcome = installmentFormToBody(values, cardId);
    if (!outcome.ok) {
      setErrors(outcome.errors);
      setMessage("Revise os campos destacados.");
      return;
    }
    setErrors({});
    setPending(true);
    const result = await createInstallmentPlan(outcome.body, token);
    setPending(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setValues(EMPTY_INSTALLMENT_FORM);
    setMessage("Parcelamento registrado.");
    onSaved();
  }

  const idOf = (field: InstallmentFormField) => `${baseId}-${field}`;
  const errorIdOf = (field: InstallmentFormField) => `${baseId}-${field}-error`;
  const describedBy = (field: InstallmentFormField) => (errors[field] === undefined ? undefined : errorIdOf(field));

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Novo parcelamento" className="flex flex-col gap-4">
      <FieldBlock errorId={errorIdOf("description")} error={errors.description}>
        <TextField
          id={idOf("description")}
          label="Descrição da compra"
          value={values.description}
          aria-invalid={errors.description !== undefined}
          aria-describedby={describedBy("description")}
          onChange={(event) => update("description", event.target.value)}
        />
      </FieldBlock>
      <div className="grid gap-4 sm:grid-cols-3">
        <FieldBlock errorId={errorIdOf("totalAmount")} error={errors.totalAmount}>
          <TextField
            id={idOf("totalAmount")}
            label="Valor total"
            inputMode="decimal"
            placeholder="300,00"
            value={values.totalAmount}
            aria-invalid={errors.totalAmount !== undefined}
            aria-describedby={describedBy("totalAmount")}
            onChange={(event) => update("totalAmount", event.target.value)}
          />
        </FieldBlock>
        <FieldBlock errorId={errorIdOf("installmentCount")} error={errors.installmentCount}>
          <TextField
            id={idOf("installmentCount")}
            label={`Parcelas (1 a ${INSTALLMENT_MAX_COUNT})`}
            type="number"
            min={1}
            max={INSTALLMENT_MAX_COUNT}
            value={values.installmentCount}
            aria-invalid={errors.installmentCount !== undefined}
            aria-describedby={describedBy("installmentCount")}
            onChange={(event) => update("installmentCount", event.target.value)}
          />
        </FieldBlock>
        <FieldBlock errorId={errorIdOf("firstPlannedDate")} error={errors.firstPlannedDate}>
          <TextField
            id={idOf("firstPlannedDate")}
            label="Data da 1ª parcela"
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
          Registrar parcelamento
        </Button>
        <p role="status" aria-live="polite" className="text-sm text-muted">
          {message}
        </p>
      </div>
    </form>
  );
}
