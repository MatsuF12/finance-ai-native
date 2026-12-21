import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { fetchDashboard, useDashboard } from "@/domains/finance/hooks/use-dashboard";
import { createApiClient } from "@/infra/api-client";

const UNREACHABLE_API = "http://127.0.0.1:9";

describe("useDashboard", () => {
  it("starts in the loading state", () => {
    const markup = renderToStaticMarkup(<DashboardProbe token="session-token" />);

    expect(markup).toBe("<p>loading</p>");
  });

  it("returns unauthenticated without a session and does not call the API", async () => {
    const state = await fetchDashboard("2026-12-01", null, createApiClient(UNREACHABLE_API));

    expect(state).toEqual({ status: "unauthenticated" });
  });

  it("reports an error when the API cannot be reached", async () => {
    const state = await fetchDashboard("2026-12-01", "session-token", createApiClient(UNREACHABLE_API));

    expect(state.status).toBe("error");
  });
});

function DashboardProbe({ token }: { token: string | null }) {
  const { state } = useDashboard("2026-12-01", token);
  return <p>{state.status}</p>;
}
