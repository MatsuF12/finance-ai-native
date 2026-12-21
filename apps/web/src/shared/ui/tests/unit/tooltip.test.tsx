import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Tooltip } from "@/shared/ui/tooltip";

describe("Tooltip", () => {
  it("links the trigger to a hidden tooltip with aria-describedby", () => {
    const markup = renderToStaticMarkup(
      <Tooltip content="Explica o botão">
        {(trigger) => (
          <button type="button" {...trigger}>
            Ação
          </button>
        )}
      </Tooltip>,
    );

    const describedBy = /aria-describedby="([^"]+)"/.exec(markup)?.[1];
    expect(describedBy).toBeTruthy();
    expect(markup).toContain(`id="${describedBy}"`);
    expect(markup).toContain('role="tooltip"');
    expect(markup).toContain("hidden");
    expect(markup).toContain("Explica o botão");
  });
});
