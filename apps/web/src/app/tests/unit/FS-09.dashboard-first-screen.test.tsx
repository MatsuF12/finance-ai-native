import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import HomePage from "@/app/(app)/page";

vi.mock("@/infra/supabase-server", () => ({
  getServerSession: async () => null,
}));

async function renderHome(): Promise<string> {
  return renderToStaticMarkup(await HomePage());
}

describe("FS-09: dashboard primary, assistant secondary", () => {
  it("opens on the dashboard as the first screen", async () => {
    const markup = await renderHome();

    expect(markup).toContain("Painel");
  });

  it("FS-09 negative test: the first screen is not the assistant chat", async () => {
    const markup = await renderHome();

    expect(markup.toLowerCase()).not.toContain("assistente");
  });
});
