import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatementDetail } from "@/domains/finance/components/statement-detail";
import { StatementSection } from "@/domains/finance/components/statement-section";
import type { CardDetail, CardPurchase, CardStatement } from "@/domains/finance/types/finance-api.types";

const card = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Nubank",
  issuer: "Nubank",
  brand: null,
  account_id: null,
  account_label: "Sem conta vinculada",
  closing_day: 3,
  due_day: 10,
  payment_day: null,
  limits: { informative: true, label: "Limite informativo", actual_limit: null, configured_limit: null },
  projected_balance: "-100.00",
  created_at: "2026-12-01T00:00:00.000Z",
  updated_at: "2026-12-01T00:00:00.000Z",
} as unknown as CardDetail;

const statement = (overrides: Partial<CardStatement>): CardStatement => ({
  period_start: "2026-10-04",
  closing_date: "2026-11-03",
  due_date: "2026-11-10",
  status: "closed",
  type: "calculated",
  purchases_total: "-100.00",
  purchase_count: 1,
  imported_total: null,
  difference: null,
  paid_at: null,
  paid_amount: null,
  payable: true,
  ...overrides,
});

const purchase = (id: string, description: string, amount: string, purchaseDate: string): CardPurchase =>
  ({
    id,
    type: "correction",
    origin: "MANUAL",
    confidence_level: "undefined",
    description,
    merchant: description,
    amount,
    purchase_date: purchaseDate,
    competence_month: "2026-10-01",
    statement_period: "2026-10-04",
    account_id: null,
    card_id: card.id,
    category: null,
    location: null,
    tags: [],
    created_at: "2026-10-20T00:00:00.000Z",
    updated_at: "2026-10-20T00:00:00.000Z",
  }) as CardPurchase;

describe("StatementSection", () => {
  it("lists every cycle with its status, type and cycle range, and opens each one", () => {
    const markup = renderToStaticMarkup(
      <StatementSection
        card={card}
        statements={[statement({ status: "open", payable: false }), statement({})]}
        accounts={[]}
        token={null}
        onPaid={() => undefined}
      />,
    );

    expect(markup).toContain("Aberta");
    expect(markup).toContain("Fechada");
    expect(markup).toContain("Calculada");
    expect(markup).toContain("04/10 a 03/11");
    expect(markup).toContain("Ver compras");
    expect(markup).not.toContain("indisponível");
  });

  it("shows an audit difference in amber text when the imported total differs", () => {
    const markup = renderToStaticMarkup(
      <StatementSection
        card={card}
        statements={[statement({ type: "imported", imported_total: "-90.00", difference: "10.00" })]}
        accounts={[]}
        token={null}
        onPaid={() => undefined}
      />,
    );

    expect(markup).toContain("Importada");
    expect(markup).toContain("Diferença de R$ 10,00 em relação ao total do PDF.");
  });

  it("shows the empty state when the card has no cycle yet", () => {
    const markup = renderToStaticMarkup(
      <StatementSection card={card} statements={[]} accounts={[]} token={null} onPaid={() => undefined} />,
    );

    expect(markup).toContain("Nenhuma fatura ainda");
  });
});

describe("StatementDetail", () => {
  it("totals the purchases it shows, so the total matches the rows", () => {
    const markup = renderToStaticMarkup(
      <StatementDetail
        purchases={[
          purchase("p1", "Padaria", "-40.00", "2026-10-05"),
          purchase("p2", "Livraria", "-2.50", "2026-10-06"),
        ]}
      />,
    );

    expect(markup).toContain("Padaria");
    expect(markup).toContain("Total da fatura");
    expect(markup).toContain("R$ 42,50");
  });
});
