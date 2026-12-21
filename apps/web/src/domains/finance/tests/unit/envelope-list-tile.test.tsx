import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EnvelopeListTile } from "@/domains/finance/components/envelope-list-tile";
import { categoryOf } from "@/domains/finance/tests/support/finance-fixtures";

const pace = { spent_to_date: "0.00", elapsed_days: 10, total_days: 31, projected: "0.00", warning: false };

describe("EnvelopeListTile", () => {
  it("shows the amber pace warning when the current rhythm projects past the limit", () => {
    const markup = renderToStaticMarkup(
      <EnvelopeListTile
        categories={[
          categoryOf({
            spent: "400.00",
            limit: "500.00",
            pace: { ...pace, projected: "620.00", warning: true },
          }),
        ]}
      />,
    );

    expect(markup).toContain("Ritmo atual projeta R$ 620,00");
    expect(markup).not.toContain("Estourou");
  });

  it("shows the red overrun amount when the envelope is over its limit", () => {
    const markup = renderToStaticMarkup(
      <EnvelopeListTile
        categories={[
          categoryOf({
            spent: "550.00",
            limit: "500.00",
            overrun: { amount: "50.00", origin: "main_balance", alert: true },
          }),
        ]}
      />,
    );

    expect(markup).toContain("Estourou R$ 50,00");
    expect(markup).not.toContain("Ritmo atual projeta");
  });
});
