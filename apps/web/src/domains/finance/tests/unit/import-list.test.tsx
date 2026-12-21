import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ImportList } from "@/domains/finance/components/import-list";
import type { ImportSummary } from "@/domains/finance/types/finance-api.types";

function item(overrides: Partial<ImportSummary>): ImportSummary {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    account_id: null,
    card_id: null,
    period_start: null,
    period_end: null,
    original_filename: "extrato.pdf",
    byte_size: 1024,
    content_type: "application/pdf",
    status: "failed",
    created_at: "2020-01-01T00:00:00.000Z",
    ...overrides,
  } as ImportSummary;
}

describe("ImportList actions", () => {
  it("offers Ocultar and Excluir on an old failed import", () => {
    const markup = renderToStaticMarkup(
      <ImportList state={{ status: "ready", data: [item({})] }} token="session-token" onConfirmed={() => {}} />,
    );

    expect(markup).toContain("Ocultar");
    expect(markup).toContain("Excluir");
  });

  it("does not offer removal on a confirmed import, only hiding", () => {
    const markup = renderToStaticMarkup(
      <ImportList
        state={{ status: "ready", data: [item({ status: "confirmed" })] }}
        token="session-token"
        onConfirmed={() => {}}
      />,
    );

    expect(markup).toContain("Ocultar");
    expect(markup).not.toContain(">Excluir<");
  });

  it("shows the failure reason on a failed import", () => {
    const markup = renderToStaticMarkup(
      <ImportList
        state={{
          status: "ready",
          data: [item({ failure_code: "no-text-layer", failure_message: "Este PDF não tem texto selecionável." })],
        }}
        token="session-token"
        onConfirmed={() => {}}
      />,
    );

    expect(markup).toContain("Este PDF não tem texto selecionável.");
  });

  it("shows no hide or remove action on a recent open import", () => {
    const markup = renderToStaticMarkup(
      <ImportList
        state={{ status: "ready", data: [item({ status: "under_review", created_at: new Date().toISOString() })] }}
        token="session-token"
        onConfirmed={() => {}}
      />,
    );

    expect(markup).not.toContain("Ocultar");
    expect(markup).not.toContain("Excluir");
  });
});
