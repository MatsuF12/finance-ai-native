import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProjectionComposition } from "@/domains/finance/components/projection-composition";
import { formatBrl } from "@/domains/finance/utils/format.util";
import type { AccountProjection } from "@/domains/finance/types/finance-api.types";

const projection: AccountProjection = {
  real_balance: "1000.00",
  cards: [{ card_id: "11111111-1111-4111-8111-111111111111", name: "Visa Caixa", debt: "-65.00" }],
  projected_balance: "935.00",
};

describe("ProjectionComposition", () => {
  it("lists the real balance, each card debt and the projected total", () => {
    const markup = renderToStaticMarkup(<ProjectionComposition state={{ status: "ready", data: projection }} />);

    expect(markup).toContain("Saldo real");
    expect(markup).toContain("Fatura Visa Caixa");
    expect(markup).toContain(formatBrl("-65.00"));
    expect(markup).toContain("Saldo projetado");
    expect(markup).toContain(formatBrl("935.00"));
  });

  it("says when no card is linked", () => {
    const markup = renderToStaticMarkup(
      <ProjectionComposition
        state={{ status: "ready", data: { ...projection, cards: [], projected_balance: "1000.00" } }}
      />,
    );

    expect(markup).toContain("Nenhum cartão vinculado a esta conta.");
  });

  it("shows an error message when the projection cannot be read", () => {
    const markup = renderToStaticMarkup(
      <ProjectionComposition state={{ status: "error", message: "Não foi possível calcular a projeção." }} />,
    );

    expect(markup).toContain("Não foi possível calcular a projeção.");
  });
});
