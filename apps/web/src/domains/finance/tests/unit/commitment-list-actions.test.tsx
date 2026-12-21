import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CommitmentList } from "@/domains/finance/components/commitment-list";
import type { CommitmentItem } from "@/domains/finance/types/finance-api.types";

const planned: CommitmentItem = {
  id: "11111111-1111-4111-8111-111111111111",
  plan_id: "22222222-2222-4222-8222-222222222222",
  description: "Claro",
  number: 1,
  count: 12,
  amount: "-99.90",
  planned_date: "2026-12-10",
  status: "planned",
};

describe("CommitmentList actions", () => {
  it("renders an action beside each row when one is given", () => {
    const markup = renderToStaticMarkup(
      <CommitmentList
        items={[planned]}
        emptyText="Vazio"
        renderAction={(item) => <button>Lançar {item.description}</button>}
      />,
    );

    expect(markup).toContain("<button>Lançar Claro</button>");
  });

  it("renders no action in the read-only list", () => {
    const markup = renderToStaticMarkup(<CommitmentList items={[planned]} emptyText="Vazio" />);

    expect(markup).not.toContain("<button");
  });
});
