import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReservePanel } from "@/domains/finance/components/reserve-panel";
import { formatMoney } from "@/shared/utils/format.util";
import type { ReserveMovementsBody } from "@/domains/finance/types/finance-api.types";

const body: ReserveMovementsBody = {
  reserve_balance: "250.00",
  movements: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      type: "surplus_inflow",
      period_month: "2026-10-01",
      category: "food",
      amount: "300.00",
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      type: "overspend_outflow",
      period_month: "2026-11-01",
      category: "food",
      amount: "50.00",
    },
  ],
};

describe("ReservePanel", () => {
  it("shows the balance and the movements that built and used it", () => {
    const markup = renderToStaticMarkup(<ReservePanel state={{ status: "ready", data: body }} />);

    expect(markup).toContain(formatMoney(25000));
    expect(markup).toContain("Sobra entrou na reserva");
    expect(markup).toContain("Estouro coberto pela reserva");
    expect(markup).toContain("+" + formatMoney(30000));
    expect(markup).toContain("-" + formatMoney(5000));
  });

  it("says the reserve is empty when its balance is zero, and lists no movements", () => {
    const markup = renderToStaticMarkup(
      <ReservePanel state={{ status: "ready", data: { reserve_balance: "0.00", movements: [] } }} />,
    );

    expect(markup).toContain("Reserva vazia. Estouros usam o saldo do mês e geram alerta.");
    expect(markup).not.toContain("Uso da reserva central");
  });
});
