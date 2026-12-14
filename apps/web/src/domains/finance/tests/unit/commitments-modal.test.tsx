import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CommitmentsModal } from "@/domains/finance/components/commitments-modal";
import type { CommitmentItem, CommitmentsBody, ModalHorizon } from "@/domains/finance/types/finance-api.types";
import type { RemoteState } from "@/shared/types";

const item: CommitmentItem = {
  id: "11111111-1111-4111-8111-111111111111",
  plan_id: "22222222-2222-4222-8222-222222222222",
  description: "Notebook",
  number: 1,
  count: 3,
  amount: "-100.00",
  planned_date: "2027-01-05",
  status: "planned",
};

const ready: RemoteState<CommitmentsBody> = {
  status: "ready",
  data: { competence_month: "2026-12-01", horizon: "3m", total: "-100.00", items: [item] },
};

describe("CommitmentsModal filter", () => {
  it("marks the horizon that is selected", () => {
    const markup = render({ state: ready, horizon: "3m" });

    expect(markup).toContain('aria-pressed="true">Próximos 3 meses</button>');
    expect(markup).toContain('aria-pressed="false">Todos</button>');
  });

  it("lists the commitments returned for the selected horizon", () => {
    const markup = render({ state: ready, horizon: "3m" });

    expect(markup).toContain("Notebook");
    expect(markup).toContain("05/01");
    expect(markup).toContain("Planejada");
  });

  it("asks for the horizon of the button that was clicked", () => {
    const onHorizonChange = vi.fn();
    const modal = CommitmentsModal({
      state: ready,
      horizon: "3m",
      onHorizonChange,
      onClose: () => undefined,
    });

    findButton(modal, "Todos")?.props.onClick?.();

    expect(onHorizonChange).toHaveBeenCalledExactlyOnceWith<[ModalHorizon]>("all");
  });

  it("shows a loading text while the commitments are fetched", () => {
    const markup = render({ state: { status: "loading" }, horizon: "all" });

    expect(markup).toContain("Carregando compromissos…");
    expect(markup).toContain('aria-pressed="true">Todos</button>');
  });
});

interface RenderInput {
  state: RemoteState<CommitmentsBody>;
  horizon: ModalHorizon;
}

function render({ state, horizon }: RenderInput): string {
  return renderToStaticMarkup(
    <CommitmentsModal state={state} horizon={horizon} onHorizonChange={() => undefined} onClose={() => undefined} />,
  );
}

// The modal has no hooks, so its element tree can be walked without rendering.
function findButton(node: ReactNode, label: string): ReactElement<{ onClick?: () => void }> | null {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<{ children?: ReactNode; onClick?: () => void }>(child)) continue;
    if (child.type === "button" && child.props.children === label) return child;
    const found = findButton(child.props.children, label);
    if (found !== null) return found;
  }
  return null;
}
