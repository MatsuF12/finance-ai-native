import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InformativeLimit } from "@/domains/finance/components/informative-limit";

describe("InformativeLimit", () => {
  it("labels the limit as informative and shows no bar, warning or block", () => {
    const markup = renderToStaticMarkup(<InformativeLimit limit="1000.00" />);

    expect(markup).toContain("Limite informativo");
    expect(markup).toContain("R$");
    expect(markup).not.toMatch(/progress|alert|bloque/i);
  });
});
