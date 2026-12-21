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

const readyBody: CommitmentsBody = { competence_month: "2026-12-01", horizon: "3m", total: "-100.00", items: [item] };
const ready: RemoteState<CommitmentsBody> = { status: "ready", data: readyBody };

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

describe("CommitmentsModal dialog", () => {
  it("is a named modal dialog with its own close button", () => {
    const markup = render({ state: ready, horizon: "3m" });

    expect(markup).toContain('role="dialog"');
    expect(markup).toContain('aria-modal="true"');
    expect(markup).toContain('aria-label="Todos os compromissos"');
    expect(markup).toContain(">Fechar</button>");
  });
});

describe("CommitmentsModal writes", () => {
  it("is read-only in the demo: no launch action and no new recurring cost", () => {
    const markup = render({ state: ready, horizon: "3m" });

    expect(markup).toContain("Somente leitura");
    expect(markup).not.toContain("Lançar");
    expect(markup).not.toContain("Novo custo recorrente");
  });

  it("offers a launch action on each planned row and a new recurring cost on the live screen", () => {
    const markup = renderWritable({ state: ready, horizon: "3m" });

    expect(markup).toContain('aria-label="Lançar Notebook, parcela 1 de 3"');
    expect(markup).toContain("Novo custo recorrente");
    expect(markup).not.toContain("Somente leitura");
  });

  it("offers no launch action on a row already settled", () => {
    const paid: RemoteState<CommitmentsBody> = {
      status: "ready",
      data: { ...readyBody, items: [{ ...item, status: "paid" }] },
    };

    const markup = renderWritable({ state: paid, horizon: "3m" });

    expect(markup).not.toContain("Lançar Notebook");
  });
});

function renderWritable({ state, horizon }: RenderInput): string {
  return renderToStaticMarkup(
    <CommitmentsModal
      state={state}
      horizon={horizon}
      onHorizonChange={() => undefined}
      onClose={() => undefined}
      writes={{ token: "session-token", today: "2026-12-18", accounts: [], onChanged: () => undefined }}
    />,
  );
}

interface RenderInput {
  state: RemoteState<CommitmentsBody>;
  horizon: ModalHorizon;
}

function render({ state, horizon }: RenderInput): string {
  return renderToStaticMarkup(
    <CommitmentsModal state={state} horizon={horizon} onHorizonChange={() => undefined} onClose={() => undefined} />,
  );
}

function findButton(node: ReactNode, label: string): ReactElement<{ onClick?: () => void }> | null {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<{ children?: ReactNode; onClick?: () => void }>(child)) continue;
    if (child.type === "button" && child.props.children === label) return child;
    const found = findButton(child.props.children, label);
    if (found !== null) return found;
  }
  return null;
}
