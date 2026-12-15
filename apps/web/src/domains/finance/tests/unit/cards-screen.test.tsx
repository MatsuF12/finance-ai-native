import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CardsScreen } from "@/domains/finance/components/cards-screen";
import { StatementPaymentForm } from "@/domains/finance/components/statement-payment-form";
import type { CardItem } from "@/domains/finance/types/finance-api.types";

const unlinkedCard: CardItem = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Nubank",
  issuer: "Nubank",
  brand: null,
  account_id: null,
  account_label: "Sem conta vinculada",
  closing_day: 5,
  due_day: 12,
  payment_day: null,
  limits: {
    informative: true,
    label: "Limite informativo",
    actual_limit: "5000.00",
    configured_limit: null,
  },
  created_at: "2026-12-01T00:00:00.000Z",
  updated_at: "2026-12-01T00:00:00.000Z",
};

describe("CardsScreen", () => {
  it("starts with the loading message while the cards load", () => {
    const markup = renderToStaticMarkup(<CardsScreen token="session-token" />);

    expect(markup).toContain("Cartões");
    expect(markup).toContain("Carregando cartões…");
  });

  it("offers 'Sem conta vinculada' as the payment account when the card has no account", () => {
    const markup = renderToStaticMarkup(<StatementPaymentForm card={unlinkedCard} accounts={[]} token={null} />);

    expect(markup).toContain("Sem conta vinculada");
  });
});
