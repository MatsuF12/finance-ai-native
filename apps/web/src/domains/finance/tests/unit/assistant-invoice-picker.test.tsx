import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AssistantInvoicePicker } from "@/domains/finance/components/assistant-invoice-picker";
import type { CardItem } from "@/domains/finance/types/finance-api.types";
import type { RemoteState } from "@/shared/types";

const ACCOUNT_A = "11111111-1111-4111-8111-111111111111";
const ACCOUNT_B = "22222222-2222-4222-8222-222222222222";

function card(id: string, name: string, accountId: string | null): CardItem {
  return { id, name, account_id: accountId } as CardItem;
}

const cards: RemoteState<CardItem[]> = {
  status: "ready",
  data: [
    card("card-a", "Visa Gold", ACCOUNT_A),
    card("card-b", "Mastercard Black", ACCOUNT_B),
    card("card-free", "Livre", null),
  ],
};

interface RenderInput {
  cardId?: string;
  cycle?: string;
  message?: string | null;
  state?: RemoteState<CardItem[]>;
}

function render({ cardId = "", cycle = "", message = null, state = cards }: RenderInput = {}): string {
  return renderToStaticMarkup(
    <AssistantInvoicePicker
      cards={state}
      accountId={ACCOUNT_A}
      cardId={cardId}
      cycle={cycle}
      message={message}
      onCardChange={() => undefined}
      onCycleChange={() => undefined}
    />,
  );
}

describe("AssistantInvoicePicker", () => {
  it("offers the bank statement first, and no cycle date until a card is chosen", () => {
    const markup = render();

    expect(markup).toContain("Extrato bancário (sem cartão)");
    expect(markup).not.toContain("Início do ciclo da fatura");
  });

  it("offers only the cards of the chosen account and the cards with no account", () => {
    const markup = render();

    expect(markup).toContain("Fatura do cartão Visa Gold");
    expect(markup).toContain("Fatura do cartão Livre");
    expect(markup).not.toContain("Mastercard Black");
  });

  it("asks for the cycle start once a card is chosen", () => {
    const markup = render({ cardId: "card-a" });

    expect(markup).toContain("Início do ciclo da fatura");
    expect(markup).toContain('type="date"');
  });

  it("shows the reason an invoice cannot be sent yet", () => {
    const markup = render({ cardId: "card-a", message: "Informe o início do ciclo da fatura." });

    expect(markup).toContain('role="alert"');
    expect(markup).toContain("Informe o início do ciclo da fatura.");
  });

  it("reports a card list that failed to load", () => {
    const markup = render({ state: { status: "error", message: "Não foi possível carregar os cartões." } });

    expect(markup).toContain("Não foi possível carregar os cartões.");
  });
});
