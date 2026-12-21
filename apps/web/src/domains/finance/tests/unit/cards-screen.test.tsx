import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CardsScreen } from "@/domains/finance/components/cards-screen";
import { StatementPaymentForm } from "@/domains/finance/components/statement-payment-form";
import type { CardStatement } from "@/domains/finance/types/finance-api.types";

const closedStatement = {
  period_start: "2026-11-04",
  closing_date: "2026-12-03",
  due_date: "2026-12-10",
  status: "closed",
  type: "calculated",
  purchases_total: "-100.00",
  purchase_count: 2,
  imported_total: null,
  difference: null,
  paid_at: null,
  paid_amount: null,
  payable: true,
} satisfies CardStatement;

describe("CardsScreen", () => {
  it("starts with a skeleton in place of the card list while the cards load", () => {
    const markup = renderToStaticMarkup(<CardsScreen token="session-token" />);

    expect(markup).toContain("Cartões");
    expect(markup).toContain("animate-pulse");
    expect(markup).toContain("Novo cartão");
  });

  it("offers 'Sem conta vinculada' as the payment account when the card has no account", () => {
    const markup = renderToStaticMarkup(
      <StatementPaymentForm
        cardId="11111111-1111-4111-8111-111111111111"
        cardLinkedAccountId={null}
        statement={closedStatement}
        accounts={[]}
        token={null}
        onPaid={() => undefined}
      />,
    );

    expect(markup).toContain("Sem conta vinculada");
    expect(markup).toContain("Valor da fatura");
  });

  it("asks for the payment date and never for a typed cycle start (FS-29)", () => {
    const markup = renderToStaticMarkup(
      <StatementPaymentForm
        cardId="11111111-1111-4111-8111-111111111111"
        cardLinkedAccountId="22222222-2222-4222-8222-222222222222"
        statement={closedStatement}
        accounts={[]}
        token={null}
        onPaid={() => undefined}
      />,
    );

    expect(markup).toContain("Data do pagamento");
    expect(markup).not.toContain("Início do ciclo");
    expect(markup).toContain("Conta vinculada ao cartão");
  });
});
