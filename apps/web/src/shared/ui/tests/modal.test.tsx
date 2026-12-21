import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Modal } from "@/shared/ui/modal";

describe("Modal", () => {
  it("renders nothing while closed", () => {
    const markup = renderToStaticMarkup(
      <Modal open={false} title="Adicionar banco" onClose={() => undefined}>
        <p>conteúdo</p>
      </Modal>,
    );

    expect(markup).toBe("");
  });

  it("renders an accessible dialog labelled by its title when open", () => {
    const markup = renderToStaticMarkup(
      <Modal open title="Adicionar banco" onClose={() => undefined}>
        <p>conteúdo</p>
      </Modal>,
    );

    const labelledBy = /aria-labelledby="([^"]+)"/.exec(markup)?.[1];
    expect(markup).toContain('role="dialog"');
    expect(markup).toContain('aria-modal="true"');
    expect(labelledBy).toBeDefined();
    expect(markup).toContain(`<h2 id="${labelledBy}"`);
    expect(markup).toContain("Adicionar banco</h2>");
    expect(markup).toContain("animate-sheet-rise");
  });
});
