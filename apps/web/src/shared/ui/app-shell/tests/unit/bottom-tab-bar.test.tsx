import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AppShellProvider } from "@/shared/ui/app-shell/app-shell-context";
import { BottomTabBar } from "@/shared/ui/app-shell/bottom-tab-bar";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

describe("BottomTabBar", () => {
  it("shows at most five items: three routes, the assistant and the more menu", () => {
    const markup = renderToStaticMarkup(
      <AppShellProvider>
        <BottomTabBar />
      </AppShellProvider>,
    );

    const items = markup.match(/<(a|button) /g) ?? [];
    expect(items).toHaveLength(5);
    expect(markup).toContain("Assistente");
    expect(markup).toContain("Mais");
  });
});
