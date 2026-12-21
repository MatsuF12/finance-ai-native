import { CategoryOptions } from "@/domains/finance/components/category-options";
import { SourceOptions } from "@/domains/finance/components/source-options";
import type { AccountItem, CardItem } from "@/domains/finance/types/finance-api.types";
import type { TransactionFilter } from "@/domains/finance/utils/transaction-list.util";
import { SelectField } from "@/shared/ui/select-field";

interface TransactionFiltersProps {
  filter: TransactionFilter;
  onChange: (filter: TransactionFilter) => void;
  accounts: AccountItem[];
  cards: CardItem[];
}

export function TransactionFilters({ filter, onChange, accounts, cards }: TransactionFiltersProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <SelectField
        label="Conta ou cartão"
        value={filter.source}
        onChange={(event) => onChange({ ...filter, source: event.target.value })}
      >
        <option value="">Todas as contas e cartões</option>
        <SourceOptions accounts={accounts} cards={cards} />
      </SelectField>
      <SelectField
        label="Categoria"
        value={filter.category}
        onChange={(event) => onChange({ ...filter, category: event.target.value })}
      >
        <option value="">Todas as categorias</option>
        <CategoryOptions />
      </SelectField>
    </div>
  );
}
