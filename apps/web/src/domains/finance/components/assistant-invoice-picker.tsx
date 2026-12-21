import { TextField } from "@/shared/ui/text-field";
import { SelectField } from "@/shared/ui/select-field";
import { cardsForAccount } from "@/domains/finance/utils/invoice-selection.util";
import type { CardItem } from "@/domains/finance/types/finance-api.types";
import type { RemoteState } from "@/shared/types";

interface AssistantInvoicePickerProps {
  cards: RemoteState<CardItem[]>;
  accountId: string;
  cardId: string;
  cycle: string;
  message: string | null;
  onCardChange: (id: string) => void;
  onCycleChange: (value: string) => void;
}

export function AssistantInvoicePicker({
  cards,
  accountId,
  cardId,
  cycle,
  message,
  onCardChange,
  onCycleChange,
}: AssistantInvoicePickerProps) {
  if (cards.status === "error")
    return (
      <p role="alert" className="text-xs text-danger">
        {cards.message}
      </p>
    );
  if (cards.status === "loading") return <p className="text-xs text-muted">Carregando cartões…</p>;
  if (cards.status !== "ready") return null;
  const options = cardsForAccount(cards.data, accountId);

  return (
    <div className="flex flex-col gap-2">
      <SelectField label="Tipo de extrato" value={cardId} onChange={(event) => onCardChange(event.target.value)}>
        <option value="">Extrato bancário (sem cartão)</option>
        {options.map((card) => (
          <option key={card.id} value={card.id}>
            Fatura do cartão {card.name}
          </option>
        ))}
      </SelectField>
      {cardId === "" ? null : (
        <TextField
          label="Início do ciclo da fatura"
          type="date"
          name="statement_period"
          required
          value={cycle}
          onChange={(event) => onCycleChange(event.target.value)}
        />
      )}
      {message === null ? null : (
        <p role="alert" className="text-xs text-danger">
          {message}
        </p>
      )}
    </div>
  );
}
