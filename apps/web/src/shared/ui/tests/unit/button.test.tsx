import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "@/shared/ui/button";

describe("Button", () => {
  it("renders the label without spinner or busy state by default", () => {
    const markup = renderToStaticMarkup(<Button>Entrar</Button>);

    expect(markup).toContain("Entrar");
    expect(markup).not.toContain("animate-spin-ring");
    expect(markup).not.toContain("aria-busy");
    expect(markup).not.toContain('disabled=""');
  });

  it("while loading, shows the spinner, sets aria-busy and disables the button", () => {
    const markup = renderToStaticMarkup(<Button loading>Entrar</Button>);

    expect(markup).toContain("animate-spin-ring");
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('disabled=""');
    expect(markup).toContain("Entrar");
  });

  it("keeps the label in the DOM while loading so the width does not change", () => {
    const markup = renderToStaticMarkup(<Button loading>Salvar alterações</Button>);

    expect(markup).toContain("Salvar alterações");
    expect(markup).toContain("opacity-0");
  });
});
