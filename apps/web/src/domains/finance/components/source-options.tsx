import type { AccountItem, CardItem } from "@/domains/finance/types/finance-api.types";

export function SourceOptions({ accounts, cards }: { accounts: AccountItem[]; cards: CardItem[] }) {
  return (
    <>
      <optgroup label="Contas">
        {accounts.map((account) => (
          <option key={account.id} value={`account:${account.id}`}>
            {account.name}
          </option>
        ))}
      </optgroup>
      <optgroup label="Cartões">
        {cards.map((card) => (
          <option key={card.id} value={`card:${card.id}`}>
            {card.name}
          </option>
        ))}
      </optgroup>
    </>
  );
}
