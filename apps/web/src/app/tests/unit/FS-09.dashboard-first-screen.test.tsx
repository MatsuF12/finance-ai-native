import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HomePage from "@/app/page";

describe("FS-09: dashboard primary, assistant secondary", () => {
  it("opens on the dashboard as the first screen", () => {
    const markup = renderToStaticMarkup(<HomePage />);

    expect(markup).toContain("Painel");
  });

  it("FS-09 negative test: the first screen is not the assistant chat", () => {
    const markup = renderToStaticMarkup(<HomePage />);

    expect(markup.toLowerCase()).not.toContain("assistente");
  });
});
